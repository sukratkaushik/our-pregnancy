import React, { useState } from 'react';
import { usePlanner } from '../store';
import { ShieldCheck, QrCode, Smartphone, ExternalLink, Heart, Sparkles, CheckCircle2, PhoneCall } from 'lucide-react';
import { CrossPlatformUpgradeModal } from './CrossPlatformUpgradeModal';

export const RightAdRail: React.FC = () => {
  const { state } = usePlanner();
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const isPro = state.planTier === 'premium' || state.isPremium || state.isAdmin;

  return (
    <aside className="hidden xl:flex flex-col gap-5 w-[300px] shrink-0 sticky top-[86px] pb-8 no-print select-none">
      {/* Ad / Sponsorship Container: Standard IAB Medium Rectangle (300x250) */}
      <div className="w-[300px] min-h-[250px] bg-white dark:bg-[#1B2936] rounded-2xl border border-border/75 dark:border-border/20 p-4 shadow-3xs flex flex-col justify-between relative overflow-hidden transition-all group">
        {/* Ad Header Label (Standard Google / IAB Publisher Requirement) */}
        <div className="flex items-center justify-between text-[10px] font-bold tracking-wider uppercase text-charcoal/45 dark:text-stone-400 mb-2">
          <span>{isPro ? "Member Privilege" : "Sponsored Partner"}</span>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-charcoal/5 dark:bg-white/5 border border-border/50">IAB 300×250</span>
        </div>

        {isPro ? (
          /* Pro User: Ad-Free Experience / Priority Care Privilege */
          <div className="flex-1 flex flex-col justify-center items-center text-center py-2 space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="font-serif text-[16px] font-bold text-charcoal dark:text-cream">Ad-Free Workspace</div>
              <p className="text-[12px] text-charcoal/65 dark:text-cream/70 mt-0.5 leading-snug">
                Your Pro subscription guarantees an uncluttered, private maternal sanctuary with zero 3rd-party tracking.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-pale/60 dark:bg-sage/15 text-sage-dark dark:text-sage text-[11px] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Full Privacy Protected</span>
            </div>
          </div>
        ) : (
          /* Free User: Clean Maternal Health Sponsored Partner Card */
          <div className="flex-1 flex flex-col justify-between py-1">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sage animate-pulse" />
                <span className="text-[11px] font-semibold text-sage-dark dark:text-sage uppercase tracking-wide">
                  Verified Prenatal Care
                </span>
              </div>
              <h4 className="font-serif text-[15px] font-bold text-charcoal dark:text-cream leading-snug">
                Certified Folic Acid &amp; DHA Essentials
              </h4>
              <p className="text-[12px] text-charcoal/70 dark:text-cream/75 leading-relaxed">
                Formulated according to ACOG &amp; ICMR clinical recommendations for neural tube and fetal brain growth.
              </p>
            </div>

            <div className="mt-3 pt-3 border-t border-border/60 dark:border-border/10 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-charcoal/60 dark:text-stone-300">Lab-tested • 100% Vegan</span>
              <button
                type="button"
                onClick={() => setShowUpgradeModal(true)}
                className="text-[11px] font-bold text-sage-dark dark:text-sage hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Learn More</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cross-Device Mobile Companion Card (High Conversion / Sync) */}
      <div className="w-[300px] bg-gradient-to-br from-sage-pale/40 via-white to-cream/60 dark:from-white/5 dark:to-charcoal/20 rounded-2xl border border-sage/25 dark:border-border/20 p-4 shadow-3xs space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sage-pale dark:bg-sage/15 flex items-center justify-center text-sage-dark dark:text-sage shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-wider uppercase text-sage-dark dark:text-sage">Mobile App Sync</div>
            <div className="font-serif text-[14px] font-bold text-charcoal dark:text-cream leading-tight">Take OPIN Everywhere</div>
          </div>
        </div>

        <div className="flex items-center gap-3 bg-white dark:bg-charcoal/40 p-2.5 rounded-xl border border-border/60 dark:border-border/10">
          <img
            src="/marketing/ourpregnancy_qr_code.png"
            alt="Scan QR for Mobile App"
            className="w-16 h-16 object-contain rounded-lg border border-border/40 p-1 bg-white shrink-0"
          />
          <div className="flex-1 min-w-0 text-left">
            <div className="text-[11.5px] font-semibold text-charcoal dark:text-cream leading-tight">Scan with Camera</div>
            <p className="text-[10.5px] text-charcoal/60 dark:text-stone-300 mt-1 leading-snug">
              Instant sync to Apple iOS &amp; Android phones.
            </p>
          </div>
        </div>
      </div>

      {/* Emergency Quick-Dial / 24/7 Maternity Triage Info */}
      <div className="w-[300px] bg-white dark:bg-[#1B2936] rounded-2xl border border-border/75 dark:border-border/20 p-4 shadow-3xs space-y-2.5">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
          <Heart className="w-3.5 h-3.5 fill-rose-500/20 text-rose-500" />
          <span>Clinical Safety Net</span>
        </div>
        <div className="font-serif text-[13.5px] font-semibold text-charcoal dark:text-cream leading-snug">
          24/7 Emergency Maternity Helpline
        </div>
        <p className="text-[11.5px] text-charcoal/65 dark:text-cream/70 leading-relaxed">
          If you experience severe cramping, sudden swelling, or diminished fetal kicks, contact emergency triage immediately.
        </p>
        <div className="pt-2 flex items-center justify-between text-[11px] font-bold text-charcoal dark:text-cream">
          <span className="flex items-center gap-1.5 text-sage-dark dark:text-sage">
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Dial 112 / 102</span>
          </span>
          <span className="text-charcoal/50 text-[10px]">National Helpline</span>
        </div>
      </div>

      <CrossPlatformUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
      />
    </aside>
  );
};