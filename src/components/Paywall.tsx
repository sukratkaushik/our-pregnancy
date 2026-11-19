import React, { useState, useEffect } from 'react';
import { usePlanner } from '../store';
import { 
  Bot, 
  Sparkles, 
  ShieldCheck, 
  Loader2, 
  Gift, 
  Users, 
  Calendar, 
  HeartHandshake, 
  UtensilsCrossed, 
  FileText, 
  CheckCircle2, 
  Smartphone,
  Check,
  LockOpen
} from 'lucide-react';
import { navigate } from '../utils/navigation';
import { triggerHaptic, getPlatform } from '../utils/nativeBridge';
import { getLocalMonetizationConfig } from '../utils/monetizationConfig';
import { getProPricing, PRO_PROMO_MONTHLY_PRICE } from '../utils/proPricing';
import {
  fetchProSubscriptionProduct,
  purchaseProSubscription,
  restorePurchases,
  ResolvedStoreSubscription
} from '../utils/revenueCatService';
import { auth, updateUserSubscription } from '../firebase';
import { RotateCcw, ExternalLink } from 'lucide-react';
import { CrossPlatformUpgradeModal } from './CrossPlatformUpgradeModal';

interface PaywallProps {
  children: React.ReactNode;
  featureName: 'AskOurPregnancy' | 'FoodScanner' | 'PartnerSync' | 'EhrExports';
}

interface FeatureConfig {
  tier: 'standard' | 'premium';
  badge: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  perks: {
    icon: React.ElementType;
    title: string;
    desc: string;
  }[];
  includedSummary: string;
}

const FEATURE_CONFIGS: Record<PaywallProps['featureName'], FeatureConfig> = {
  PartnerSync: {
    tier: 'premium',
    badge: 'Pro Plan • Partner Companion',
    title: 'Sync Your Journey Together',
    subtitle: 'Keep your partner connected to every movement, appointment, and milestone in real time.',
    icon: Users,
    perks: [
      {
        icon: Smartphone,
        title: 'Real-Time Kick & Wellness Alerts',
        desc: 'Instant notifications on your partner’s device when baby moves or daily logs update.'
      },
      {
        icon: Calendar,
        title: 'Shared Checklists & Milestones',
        desc: 'Keep both parents aligned on prenatal visits, trimester prep, and hospital bags.'
      },
      {
        icon: ShieldCheck,
        title: 'Zero-Knowledge P2P Encryption',
        desc: 'Direct peer-to-peer sync with private encryption. Your memories never touch third parties.'
      }
    ],
    includedSummary: 'Includes 24/7 Ask OPIN AI, Food & Meal Guide & Personal Pregnancy Vault'
  },
  AskOurPregnancy: {
    tier: 'premium',
    badge: 'Pro Plan • 24/7 AI Companion',
    title: 'Warm, Empathetic Maternal Guidance',
    subtitle: 'Ask about pregnancy milestones, trimester changes, cravings, or hospital bag prep anytime, day or night.',
    icon: Bot,
    perks: [
      {
        icon: Sparkles,
        title: 'Unlimited Trimester Q&A',
        desc: 'Instant compassionate wellness guidance tailored specifically to your gestational week.'
      },
      {
        icon: ShieldCheck,
        title: 'Evidence-Informed Maternal Wellness',
        desc: 'Thoughtful educational answers on nutrition, rest, movement, and preparing for doctor visits.'
      },
      {
        icon: HeartHandshake,
        title: 'Personalized to Your Journey',
        desc: 'Context-aware responses factoring in your trimester, diet preferences, and birth plan wishes.'
      }
    ],
    includedSummary: 'Includes AI Food Guide, Personal Pregnancy Vault & Real-Time Partner Sync'
  },
  FoodScanner: {
    tier: 'premium',
    badge: 'Pro Plan • AI Nutrition Guide',
    title: 'Nourish Safely, Every Meal',
    subtitle: 'Scan meals, restaurant dishes, and packaged snacks for pregnancy-friendly ingredients.',
    icon: UtensilsCrossed,
    perks: [
      {
        icon: ShieldCheck,
        title: 'Instant Ingredient & Spice Insights',
        desc: 'Identifies unpasteurized dairy, raw sprouts, high-mercury fish, and traditional warming spices.'
      },
      {
        icon: Sparkles,
        title: 'Trimester-Specific Nutrient Balancing',
        desc: 'Highlights iron, calcium, folate, and protein density in everyday Indian and global meals.'
      },
      {
        icon: CheckCircle2,
        title: 'Wholesome Craving Swaps',
        desc: 'Delicious, nourishing alternatives for street foods, sweets, and spicy cravings.'
      }
    ],
    includedSummary: 'Includes 24/7 Ask OPIN AI, Personal Pregnancy Vault & Real-Time Partner Sync'
  },
  EhrExports: {
    tier: 'premium',
    badge: 'Pro Plan • Personal Vault',
    title: 'Personal Pregnancy Folder & Notes',
    subtitle: 'Organize your pregnancy keepsake photos, visit notes, and printable milestone summaries in one private folder.',
    icon: FileText,
    perks: [
      {
        icon: FileText,
        title: 'One-Tap Printable Pregnancy Summary',
        desc: 'Formatted personal milestone, birth plan, and checklist PDF ready to print or share with family.'
      },
      {
        icon: ShieldCheck,
        title: 'Visit Questions & Checklist Organizer',
        desc: 'Keep all your appointment questions, notes, and hospital bag checklists neatly organized in one place.'
      },
      {
        icon: Sparkles,
        title: 'Plain-Language Note Summarizer',
        desc: 'Get easy-to-read plain-language educational explanations for your saved notes and documents.'
      }
    ],
    includedSummary: 'Includes 24/7 Ask OPIN AI, Food & Meal Guide & Real-Time Partner Sync'
  }
};

const checkAccess = (tier: 'free' | 'standard' | 'premium' | undefined, feature: string, isAdmin: boolean = false) => {
  if (isAdmin) return true;
  if (tier === 'premium' || tier === 'standard') return true;

  // In the 2-Tier model (Free vs Bloom PRO):
  // MaternalCare, GovernmentSchemes, and Postpartum are 100% FREE for all mothers!
  // Only Bloom PRO features require a premium subscription:
  const proFeatures = ['AskOurPregnancy', 'FoodScanner', 'EhrExports', 'PartnerSync'];
  if (!proFeatures.includes(feature)) {
    return true; // 100% Free
  }
  return false;
};

export const Paywall: React.FC<PaywallProps> = ({ children, featureName }) => {
  const { state, updateState } = usePlanner();
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedMonths, setSelectedMonths] = useState<number>(3); // 3 months default for best value
  const [showCrossPlatformModal, setShowCrossPlatformModal] = useState(false);

  const [iosNotice, setIosNotice] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
  const [isRestoringIos, setIsRestoringIos] = useState(false);
  const [isLoadingStore, setIsLoadingStore] = useState(false);
  const [resolvedSub, setResolvedSub] = useState<ResolvedStoreSubscription | null>(null);

  const iosConfig = getLocalMonetizationConfig();
  const currentPlatform = getPlatform();
  const isIos = currentPlatform === 'ios';
  const isAndroid = currentPlatform === 'android';
  const isNativeMobile = isIos || isAndroid;

  const planTier = state.planTier || (state.isPremium ? 'premium' : 'free');
  const hasAccess = checkAccess(planTier, featureName, state.isAdmin);

  const loadNativeStoreProduct = async () => {
    if (!isNativeMobile) return;
    setIsLoadingStore(true);
    const { subscription, error } = await fetchProSubscriptionProduct();
    if (subscription) {
      setResolvedSub(subscription);
      setIosNotice(null);
    } else if (error) {
      setIosNotice({ type: 'error', message: error });
    }
    setIsLoadingStore(false);
  };

  useEffect(() => {
    if (isNativeMobile && !hasAccess) {
      loadNativeStoreProduct();
    }
  }, [isNativeMobile, hasAccess]);

  const regularPriceLabel = resolvedSub?.priceString || `$${iosConfig.regularPriceUsd.toFixed(2)}`;
  const hasIntroOffer = resolvedSub ? Boolean(resolvedSub.introPriceString) : true;
  const introPriceLabel = resolvedSub?.introPriceString || `$${iosConfig.introPriceUsd.toFixed(2)}`;
  const introMonths = resolvedSub?.introCycles || (isAndroid ? 3 : 12);
  const ctaPriceLabel = hasIntroOffer ? introPriceLabel : regularPriceLabel;

  if (hasAccess) {
    return <>{children}</>;
  }

  // If on iOS or Android and admin disabled the respective paywall, allow free access:
  if (isIos && !iosConfig.isIosPaywallActive) {
    return <>{children}</>;
  }
  if (isAndroid && !iosConfig.isAndroidPaywallActive) {
    return <>{children}</>;
  }

  const handleIosPurchase = async () => {
    setIsProcessing(true);
    setIosNotice(null);
    triggerHaptic('medium');

    try {
      const res = await purchaseProSubscription(resolvedSub);
      if (res.success) {
        updateState({ isPremium: true, planTier: 'premium' });
        if (auth.currentUser?.uid) {
          updateUserSubscription(auth.currentUser.uid, 'premium', 1).catch(err => {
            console.warn('Could not sync subscription to Firestore:', err);
          });
        }
        setIosNotice({ type: 'success', message: 'Welcome to Pro! All features unlocked.' });
        triggerHaptic('heavy');
      } else if (res.error && !res.error.toLowerCase().includes('cancel')) {
        setIosNotice({ type: 'error', message: res.error });
      }
    } catch (err: any) {
      setIosNotice({ type: 'error', message: err?.message || 'Transaction could not be completed.' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleIosRestore = async () => {
    setIsRestoringIos(true);
    setIosNotice(null);
    triggerHaptic('light');

    try {
      const res = await restorePurchases();
      if (res.isActive) {
        updateState({ isPremium: true, planTier: 'premium' });
        if (auth.currentUser?.uid) {
          updateUserSubscription(auth.currentUser.uid, 'premium', 1).catch(err => {
            console.warn('Could not sync restored subscription to Firestore:', err);
          });
        }
        setIosNotice({ type: 'success', message: 'Your subscription was successfully restored!' });
        triggerHaptic('heavy');
      } else {
        setIosNotice({
          type: 'error',
          message: isAndroid
            ? 'No active Pro subscription found for this Google Play account.'
            : 'No active Pro subscription found for this Apple ID.'
        });
      }
    } catch (err: any) {
      setIosNotice({ type: 'error', message: err?.message || 'Could not restore purchases.' });
    } finally {
      setIsRestoringIos(false);
    }
  };

  const config = FEATURE_CONFIGS[featureName];
  const isPremiumFeature = config.tier === 'premium';
  const HeroIcon = config.icon;

  // 2-Tier Pricing: Regular ₹999/month, 50% OFF launch offer (₹499/mo), plus ₹50 off per full 3 months
  const {
    originalTotal: originalTotalPrice,
    finalTotal: finalTotalPrice,
    totalSavings: discountAmount,
    perMonth: perMonthPrice
  } = getProPricing(selectedMonths);
  const threeMonthPricing = getProPricing(3);
  const nineMonthPricing = getProPricing(9);

  const durationOptions = [
    {
      months: 1,
      title: '1 Month',
      subtitle: `₹${PRO_PROMO_MONTHLY_PRICE}/mo`,
      badge: '50% OFF',
      tag: null,
      highlight: false
    },
    {
      months: 3,
      title: '3 Months',
      subtitle: `₹${threeMonthPricing.perMonth}/mo`,
      badge: `Extra ₹${threeMonthPricing.durationDiscount} OFF`,
      tag: 'Most Popular',
      highlight: true
    },
    {
      months: 9,
      title: 'Full Journey',
      subtitle: `₹${nineMonthPricing.perMonth}/mo`,
      badge: `Save ₹${nineMonthPricing.totalSavings.toLocaleString('en-IN')}`,
      tag: 'Best Value',
      highlight: false
    }
  ];

  const handleSelectMonths = (m: number) => {
    triggerHaptic('selection');
    setSelectedMonths(m);
  };

  const handlePayment = () => {
    triggerHaptic('medium');
    setShowCrossPlatformModal(true);
  };

  const handleActivateVip = () => {
    triggerHaptic('success');
    updateState({ 
      isPremium: true, 
      planTier: 'premium' 
    });
  };

  if (isNativeMobile) {
    return (
      <div className="animate-in fade-in duration-300 pb-10 space-y-5 max-w-xl mx-auto">
        <div className="bg-white border border-border/80 rounded-2xl shadow-2xs overflow-hidden">
          {/* Header */}
          <div className="p-5 sm:p-6 border-b border-border/60 bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-900 text-white">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-wide uppercase bg-amber-400/20 text-amber-300 border border-amber-400/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Special Launch Offer • Save {iosConfig.discountPercentage}%</span>
              </span>
              <span className="text-[11px] font-medium text-white/70 bg-white/10 px-2.5 py-0.5 rounded-full">
                {isAndroid ? 'Google Play Billing' : 'Apple In-App Purchase'}
              </span>
            </div>

            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-amber-400/20 text-amber-300 border border-amber-400/30">
                <HeroIcon className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-serif text-[22px] sm:text-[24px] font-bold text-white leading-snug">
                  {config.title}
                </h2>
                <p className="text-[13px] text-white/80 mt-1 leading-relaxed">
                  {config.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Perks */}
          <div className="p-5 sm:p-6 space-y-3 bg-white">
            <span className="text-[11px] uppercase tracking-wider font-bold text-medium block">
              What's included in Pro
            </span>

            <div className="space-y-2.5">
              {config.perks.map((perk, idx) => {
                const PerkIcon = perk.icon;
                return (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50/70 border border-border/70">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-amber-100/70 text-amber-800">
                      <PerkIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <h4 className="text-[13px] font-semibold text-charcoal leading-snug">{perk.title}</h4>
                      <p className="text-[12px] text-medium leading-relaxed">{perk.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11.5px] text-medium/80 italic pt-1 text-center sm:text-left">
              ✨ {config.includedSummary}
            </p>
          </div>
        </div>

        {/* Pricing Card */}
        <div className="bg-white border border-border/80 rounded-2xl shadow-2xs p-5 sm:p-6 space-y-4">
          {iosNotice && (
            <div className={`p-3 rounded-xl text-[13px] text-center font-medium space-y-2 ${
              iosNotice.type === 'success' ? 'bg-green-50 border border-green-200 text-green-700' : 'bg-red-50 border border-red-200 text-red-700'
            }`}>
              <p>{iosNotice.message}</p>
              {iosNotice.type === 'error' && (
                <button
                  type="button"
                  onClick={loadNativeStoreProduct}
                  disabled={isLoadingStore || isProcessing}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-900 text-[11.5px] font-bold cursor-pointer"
                >
                  <RotateCcw className={`w-3 h-3 ${isLoadingStore ? 'animate-spin' : ''}`} />
                  <span>{isLoadingStore ? 'Retrying...' : 'Retry Store Connection'}</span>
                </button>
              )}
            </div>
          )}

          <div className="p-4 rounded-2xl bg-amber-50/60 border-2 border-amber-400/60 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 bg-amber-200/60 px-2 py-0.5 rounded">
                Monthly Pro Pass
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-bold text-charcoal font-sans">
                  {isLoadingStore ? '...' : ctaPriceLabel}
                </span>
                {hasIntroOffer && !isLoadingStore && (
                  <span className="text-[13px] text-light line-through font-medium">{regularPriceLabel}</span>
                )}
                <span className="text-[12px] text-medium font-medium">/ month</span>
              </div>
              <p className="text-[11px] text-medium mt-0.5">
                {hasIntroOffer
                  ? `Intro rate for ${introMonths} months, then ${regularPriceLabel}/mo • Cancel anytime`
                  : isAndroid
                  ? 'Renews monthly • Cancel anytime in Google Play Subscriptions'
                  : 'Renews monthly • Cancel anytime in Apple ID Settings'}
              </p>
            </div>
            {hasIntroOffer && (
              <span className="bg-neutral-900 text-amber-300 text-[11px] font-bold px-2.5 py-1 rounded-full shadow-sm">
                Save {iosConfig.discountPercentage}%
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleIosPurchase}
            disabled={isProcessing || isRestoringIos}
            className="w-full py-3.5 rounded-2xl font-bold text-[15px] bg-black hover:bg-neutral-800 active:scale-[0.99] text-white flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-60"
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isAndroid ? 'Connecting with Google Play...' : 'Connecting with Apple...'}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>{isLoadingStore ? 'Loading pricing...' : `Subscribe for ${ctaPriceLabel} / month`}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleIosRestore}
            disabled={isProcessing || isRestoringIos}
            className="w-full py-1 text-center text-[12px] font-semibold text-medium hover:text-charcoal transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isRestoringIos ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
            <span>Restore Existing Purchases</span>
          </button>

          <div className="border-t border-border pt-3 text-[11px] text-light space-y-1.5 text-center leading-relaxed">
            {isAndroid ? (
              <p>
                Payment is charged to your Google Play account at confirmation. {hasIntroOffer ? `Introductory offer: ${introPriceLabel}/month for the first ${introMonths} months, then automatically renews at ${regularPriceLabel}/month` : `Automatically renews at ${regularPriceLabel}/month`} unless canceled before the end of the current billing cycle in Google Play Subscriptions.
              </p>
            ) : (
              <p>
                Payment is charged to your Apple ID account at confirmation of purchase. {hasIntroOffer ? `Introductory offer: ${introPriceLabel}/month for the first ${introMonths} months for eligible new subscribers, then automatically renews at ${regularPriceLabel}/month` : `Automatically renews at ${regularPriceLabel}/month`} unless canceled at least 24 hours before the end of the current period in your Apple ID Account Settings.
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 text-medium pt-1">
              {isAndroid && (
                <>
                  <a
                    href="https://play.google.com/store/account/subscriptions"
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-charcoal inline-flex items-center gap-1"
                  >
                    <span>Google Play Subscriptions</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <span>•</span>
                </>
              )}
              <a
                href={isAndroid ? 'https://ourpregnancy.in/terms' : 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-charcoal"
              >
                Terms of Use (EULA)
              </a>
              <span>•</span>
              <a href="https://ourpregnancy.in/privacy" target="_blank" rel="noreferrer" className="underline hover:text-charcoal">
                Privacy Policy
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300 pb-10 space-y-5 max-w-xl mx-auto">
      {/* Top Hero Card */}
      <div className="bg-white border border-border/80 rounded-2xl shadow-2xs overflow-hidden">
        {/* Soft Header Banner */}
        <div className={`p-5 sm:p-6 border-b border-border/60 ${
          isPremiumFeature 
            ? 'bg-gradient-to-br from-amber-50/80 via-cream/40 to-white' 
            : 'bg-gradient-to-br from-tulsi-light/50 via-cream/30 to-white'
        }`}>
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-semibold tracking-wide uppercase border ${
              isPremiumFeature
                ? 'bg-amber-100/70 text-amber-900 border-amber-300/40'
                : 'bg-tulsi-light text-sage-dark border-sage/20'
            }`}>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{config.badge}</span>
            </span>

            <span className="text-[11px] font-medium text-muted bg-white/80 px-2.5 py-0.5 rounded-full border border-border/60">
              One-Time Pass
            </span>
          </div>

          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
              isPremiumFeature
                ? 'bg-amber-100 text-amber-800 border-amber-200'
                : 'bg-tulsi-light text-sage-dark border-sage/25'
            }`}>
              <HeroIcon className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-serif text-[22px] sm:text-[24px] font-medium text-charcoal leading-snug">
                {config.title}
              </h2>
              <p className="text-[13px] text-medium mt-1 leading-relaxed">
                {config.subtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Feature Perks List */}
        <div className="p-5 sm:p-6 space-y-3 bg-white">
          <span className="text-[11px] uppercase tracking-wider font-bold text-medium block">
            What's included in this pack
          </span>

          <div className="space-y-2.5">
            {config.perks.map((perk, idx) => {
              const PerkIcon = perk.icon;
              return (
                <div 
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-xl bg-cream/35 border border-border/70"
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                    isPremiumFeature
                      ? 'bg-amber-100/70 text-amber-800'
                      : 'bg-tulsi-light text-sage-dark'
                  }`}>
                    <PerkIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h4 className="text-[13px] font-semibold text-charcoal leading-snug">
                      {perk.title}
                    </h4>
                    <p className="text-[12px] text-medium leading-relaxed">
                      {perk.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11.5px] text-medium/80 italic pt-1 text-center sm:text-left">
            ✨ {config.includedSummary}
          </p>
        </div>
      </div>

      {/* Pricing Card — Unified $2.99/mo ($9.99 regular) across Web, iOS & Android */}
      <div className="bg-white border border-border/80 rounded-2xl shadow-2xs p-5 sm:p-6 space-y-5">
        <div className="bg-gradient-to-br from-amber-50/70 via-cream/40 to-white rounded-2xl p-4 sm:p-5 border-2 border-amber-400/60 shadow-2xs">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-900 bg-amber-100/90 px-2.5 py-0.5 rounded-full border border-amber-300/60">
              🎉 70% OFF Intro Offer
            </span>
            <span className="text-[11px] font-bold text-white bg-neutral-900 px-2.5 py-0.5 rounded-full">
              Save 70%
            </span>
          </div>

          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-serif text-[32px] font-bold text-charcoal leading-none">
              $2.99
            </span>
            <span className="text-[16px] line-through text-muted font-normal">
              $9.99
            </span>
            <span className="text-[14px] text-medium font-medium">
              / month
            </span>
          </div>
          <p className="text-[12px] text-medium mt-1.5">
            Billed securely via Apple App Store or Google Play • Cancel anytime
          </p>
        </div>

        {/* Primary Upgrade CTA Button */}
        <button
          type="button"
          onClick={handlePayment}
          disabled={isProcessing}
          className={`w-full py-3.5 rounded-2xl font-semibold text-[15px] shadow-sm hover:shadow active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 ${
            isPremiumFeature
              ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/20'
              : 'bg-sage hover:bg-sage-dark text-white shadow-sage/20'
          }`}
        >
          {isProcessing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <LockOpen className="w-4.5 h-4.5" />
          )}
          <span>Subscribe for $2.99 / month</span>
        </button>

        {/* Demo / Tester VIP Pass Card */}
        <div className="p-3.5 bg-gradient-to-br from-tulsi-light/40 via-cream/30 to-white border border-sage/20 rounded-xl text-center space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-sage-dark font-medium text-[12.5px]">
            <Sparkles className="w-3.5 h-3.5 text-sage" />
            <span>Evaluating or Reviewing Our Pregnancy?</span>
          </div>
          <p className="text-[11.5px] text-medium leading-relaxed">
            Activate the complimentary Beta VIP Pass (OPIN30) for instant preview on this device.
          </p>
          <button
            type="button"
            onClick={handleActivateVip}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-tulsi-light/60 border border-sage/30 text-sage-dark font-semibold text-[12px] rounded-lg shadow-2xs hover:shadow-xs active:scale-95 transition-all cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-sage" />
            <span>Activate Free VIP Pass →</span>
          </button>
        </div>

        <p className="text-[11px] text-light text-center">
          Renews monthly • Cancel anytime in Apple ID or Google Play Subscriptions • 100% private, on-device encrypted storage
        </p>

        <CrossPlatformUpgradeModal
          isOpen={showCrossPlatformModal}
          onClose={() => setShowCrossPlatformModal(false)}
        />
      </div>
    </div>
  );
};
