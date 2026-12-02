import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { usePlanner } from '../store';
import { isSuperAdminEmail } from '../utils/adminConfig';
import { navigate } from '../utils/navigation';
import { auth, signInWithGoogle, signInWithApple, handleRedirectResult, triggerWelcomeEmailIfNewCallable } from '../firebase';
import {
  ShieldCheck,
  WifiOff,
  MapPin,
  Stethoscope,
  Coins,
  Activity,
  Timer,
  Heart,
  Bot,
  Camera,
  Landmark,
  Scale,
  ArrowRight,
  CheckCircle2,
  Lock,
  Loader2,
  Cloud,
  Calendar,
  Sparkles,
  Mail,
  MailCheck,
  X,
  Moon,
  Linkedin,
  Baby,
  ClipboardList,
  FileText,
  Smartphone
} from 'lucide-react';
import { FloatingChatbot } from '../components/FloatingChatbot';
import { PublicHeader } from '../components/PublicHeader';
import { isNativeApp, getPlatform, isApplePlatform } from '../utils/nativeBridge';
import { getProPricing } from '../utils/proPricing';
import { AppleIcon } from '../components/common/AppleIcon';
import { ApplePaywallModal } from '../components/ApplePaywallModal';

const CrossPlatformUpgradeModal = !__NATIVE_MOBILE__
  ? React.lazy(() => import('../components/CrossPlatformUpgradeModal').then(m => ({ default: m.CrossPlatformUpgradeModal })))
  : (() => null);

export const LandingPage: React.FC = () => {
  const isNative = isNativeApp();
  const isApple = isApplePlatform();
  const { state, updateState, restoreJourney, toggleDarkMode } = usePlanner();
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [user, setUser] = useState(auth.currentUser);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showLandingPaywall, setShowLandingPaywall] = useState(false);
  const [showCrossPlatformModal, setShowCrossPlatformModal] = useState(false);
  const [premiumMonths, setPremiumMonths] = useState(1);
  const premiumPricing = getProPricing(premiumMonths);
  const [activeShowcaseTab, setActiveShowcaseTab] = useState<'food' | 'reassurance' | 'partner' | 'timeline'>('food');

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  React.useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => setUser(u));
    return () => unsubscribe();
  }, []);

  // Handle redirect result from Google sign-in (when popup was blocked)
  React.useEffect(() => {
    if (isNative) return;
    handleRedirectResult().then(async (redirectUser) => {
      if (redirectUser) {
        const restored = await restoreJourney(redirectUser.uid);
        if (restored) {
          navigate('/dashboard');
        } else {
          updateState({ hasStartedOnboarding: true, isSetup: false });
          navigate('/setup');
        }
      }
    });
  }, [isNative]);

  const isVerified = Boolean(
    user && (
      user.emailVerified ||
      isSuperAdminEmail(user.email) ||
      user.providerData.some((p) => p.providerId === 'google.com' || p.providerId === 'apple.com')
    )
  );
  const isLoggedInAndSetup = Boolean(state.isSetup && user && isVerified);
  const isLoggedInNeedsSetup = Boolean(!state.isSetup && user && isVerified);

  const handleStart = async () => {
    try {
      if (isLoggedInAndSetup || (isNativeApp() && state.isSetup)) {
        navigate('/dashboard');
        return;
      }

      if (isLoggedInNeedsSetup) {
        setIsLoggingIn(true);
        if (user) {
          const restored = await restoreJourney(user.uid);
          if (restored) {
            navigate('/dashboard');
            return;
          }
        }
        updateState({ hasStartedOnboarding: true, isSetup: false });
        navigate('/setup');
        return;
      }

      setIsLoggingIn(true);
      const googleUser = await signInWithGoogle();
      if (googleUser) {
        setShowAuthModal(false);
        triggerWelcomeEmailIfNewCallable();

        // Try to restore from cloud
        let restored = false;
        try {
          restored = await restoreJourney(googleUser.uid);
        } catch (e) {
          console.warn("Could not restore journey:", e);
        }

        if (restored) {
          navigate('/dashboard');
        } else if (state.isSetup && state.activeJourneyId) {
          navigate('/dashboard');
        } else {
          updateState({ hasStartedOnboarding: true, isSetup: false });
          navigate('/setup');
        }
      }
    } catch (error: any) {
      const msg = String(error?.message || '').toLowerCase();
      const code = String(error?.code || '');
      console.warn("Google sign-in bypassed or failed on this device:", code, msg);

      // If running natively (e.g. Android emulator without Google Play account), seamlessly offer offline entry
      if (isNativeApp()) {
        const proceedOffline = confirm("Google sign-in is not available on this emulator/device. Would you like to open the Dashboard in offline mode?");
        if (proceedOffline) {
          if (state.isSetup) {
            navigate('/dashboard');
          } else {
            navigate('/setup');
          }
          return;
        }
      }

      if (error?.code !== 'auth/popup-closed-by-user' && !msg.includes('cancel') && !msg.includes('12501') && code !== '12501' && code !== '16') {
        console.error("Login failed", error);

        if (error?.code === 'auth/network-request-failed') {
          alert("Network request failed. Please check your internet connection.");
        } else {
          alert(`Failed to log in with Google: ${error?.message || "Please try again."}`);
        }
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsLoggingIn(true);
      const user = await signInWithGoogle();
      if (user) {
        setShowAuthModal(false);
        triggerWelcomeEmailIfNewCallable();

        // Try to restore user journey from cloud (Firestore)
        let restored = false;
        try {
          restored = await restoreJourney(user.uid);
        } catch (e) {
          console.warn("Could not restore journey:", e);
        }

        if (restored) {
          navigate('/dashboard');
        } else if (state.isSetup && state.activeJourneyId) {
          navigate('/dashboard');
        } else {
          updateState({ hasStartedOnboarding: true, isSetup: false });
          navigate('/setup');
        }
      }
    } catch (error: any) {
      const msg = String(error?.message || '').toLowerCase();
      const code = String(error?.code || '');
      if (error?.code !== 'auth/popup-closed-by-user' && !msg.includes('cancel') && !msg.includes('12501') && code !== '12501' && code !== '16') {
        console.error("Login failed", error);
        if (error?.code === 'auth/network-request-failed') {
          alert("Network request failed. Please check your internet connection and try again.");
        } else {
          alert(`Failed to log in with Google: ${error?.message || "Please try again."}`);
        }
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAppleSignIn = async () => {
    try {
      setIsLoggingIn(true);
      const user = await signInWithApple();
      if (user) {
        setShowAuthModal(false);
        triggerWelcomeEmailIfNewCallable();

        // Try to restore user journey from cloud (Firestore)
        let restored = false;
        try {
          restored = await restoreJourney(user.uid);
        } catch (e) {
          console.warn("Could not restore journey:", e);
        }

        if (restored) {
          navigate('/dashboard');
        } else if (state.isSetup && state.activeJourneyId) {
          navigate('/dashboard');
        } else {
          updateState({ hasStartedOnboarding: true, isSetup: false });
          navigate('/setup');
        }
      }
    } catch (error: any) {
      const msg = String(error?.message || '').toLowerCase();
      if (error?.code !== 'auth/popup-closed-by-user' && !msg.includes('cancel') && !msg.includes('1001')) {
        console.error("Apple Login failed", error);
        if (error?.code === 'auth/network-request-failed') {
          alert("Network request failed. Please check your internet connection and try again.");
        } else {
          alert(`Failed to log in with Apple: ${error?.message || "Please try again."}`);
        }
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-open login modal if arriving with #login or ?login
  React.useEffect(() => {
    if (window.location.hash.includes('login') || window.location.search.includes('login')) {
      setShowAuthModal(true);
    }
  }, []);

  const handleEmailClick = (email: string, e: React.MouseEvent) => {
    e.preventDefault();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(email);
      setToastMessage("Email copied to clipboard!");
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const handleAuthModalOpen = () => {
    setAuthError('');
    setShowAuthModal(true);
  };

  const clearModal = () => {
    setShowAuthModal(false);
    setAuthError('');
  };

  return (
    <div className="min-h-screen bg-cream font-sans overflow-x-hidden selection:bg-sage-pale selection:text-sage-dark text-charcoal relative">
      <Helmet>
        <title>Our Pregnancy — Secure &amp; Private Indian Pregnancy Companion</title>
        <meta name="description" content="A privacy-first, free pregnancy companion tailored for Indian mothers. Track milestones, blood pressure, kick counts, contraction timing, and scan food safety offline." />
        <link rel="canonical" href="https://ourpregnancy.in/" />
      </Helmet>

      {/* 1-Tap OAuth Auth Modal */}
      {showAuthModal && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center bg-charcoal/60 backdrop-blur-sm p-4 animate-in fade-in duration-200"
          onClick={(e) => { if (e.target === e.currentTarget) clearModal(); }}
        >
          <div className="bg-white rounded-[24px] p-7 sm:p-8 w-full max-w-[390px] shadow-2xl relative animate-in zoom-in-95 duration-200 text-center">
            <button
              type="button"
              onClick={clearModal}
              className="absolute top-4 right-4 p-2 text-medium hover:text-charcoal transition-colors rounded-full hover:bg-cream cursor-pointer"
              aria-label="Close authentication modal"
            >
              <X size={20} />
            </button>

            {/* Canonical Lotus Logo */}
            <div className="w-16 h-16 bg-cream rounded-full flex items-center justify-center mb-4 mx-auto border border-sage/20 shadow-sm">
              <img src="/logo.png" alt="Our Pregnancy Logo" className="w-10 h-10 object-contain" />
            </div>

            <h2 className="font-serif text-[23px] sm:text-[25px] font-bold text-charcoal mb-1.5 leading-snug">
              Welcome to Our Pregnancy
            </h2>
            <p className="text-[13px] sm:text-[13.5px] text-medium mb-6 leading-relaxed">
              Sign in to sync your pregnancy journey securely across all your devices with 1-tap.
            </p>

            {authError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-[12px] text-[12.5px] text-critical font-medium text-left leading-snug">
                {authError}
              </div>
            )}

            {/* Instant 1-Tap OAuth Sign-In Buttons */}
            <div className="space-y-3">
              {isApple && (
                <button
                  type="button"
                  onClick={handleAppleSignIn}
                  disabled={isLoggingIn}
                  className="w-full bg-black text-white rounded-[12px] font-bold py-3.5 px-4 hover:bg-neutral-800 transition-colors shadow-sm flex items-center justify-center gap-2.5 disabled:opacity-50 text-[15px] cursor-pointer"
                >
                  {isLoggingIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <AppleIcon className="w-4 h-4 text-white" />}
                  <span>Continue with Apple</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoggingIn}
                className={`w-full ${
                  !isApple ? 'bg-sage text-white hover:bg-sage-dark' : 'bg-white border-[1.5px] border-border text-charcoal hover:bg-cream'
                } rounded-[12px] font-bold py-3.5 px-4 transition-colors shadow-sm flex items-center justify-center gap-2.5 disabled:opacity-50 text-[15px] cursor-pointer`}
              >
                {isLoggingIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <img
                    src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    alt="Google"
                    className={`w-4 h-4 ${!isApple ? 'bg-white rounded-full p-0.5' : ''}`}
                  />
                )}
                <span>Continue with Google</span>
              </button>
            </div>

            <p className="text-[11.5px] text-light mt-4 flex items-center justify-center gap-1.5">
              <span>🔒</span>
              <span>Private &amp; encrypted. Core features 100% free.</span>
            </p>
          </div>
        </div>
      )}

      <PublicHeader 
        onLoginClick={handleAuthModalOpen}
        onSignUpClick={handleAuthModalOpen}
        isLoggingIn={isLoggingIn}
      />


      {/* Hero Section */}
      <section className={`relative px-6 ${isNative ? 'pt-36 sm:pt-40' : 'pt-28 md:pt-36'} pb-16 md:pb-24 max-w-[1200px] mx-auto z-10 flex flex-col md:flex-row items-center justify-between gap-12 overflow-visible`}>

        {/* Animated Background Blobs */}
        <div className="absolute top-0 -left-12 md:-left-24 w-72 h-72 bg-sage-light/20 rounded-full mix-blend-multiply filter blur-2xl animate-blob -z-10"></div>
        <div className="absolute top-0 right-32 w-72 h-72 bg-blush-light/20 rounded-full mix-blend-multiply filter blur-2xl animate-blob animation-delay-2000 -z-10"></div>
        <div className="absolute -bottom-8 left-1/3 w-72 h-72 bg-gold-pale/40 rounded-full mix-blend-multiply filter blur-2xl animate-blob animation-delay-4000 -z-10"></div>

        {/* Left Side: Text Content */}
        <div className="flex-1 text-left flex flex-col items-start w-full max-w-[600px] z-20">
          <div className="h-4"></div>

          <h1 className="font-serif text-[clamp(40px,6vw,72px)] leading-[1.1] text-charcoal mb-6 mt-2">
            Your pregnancy companion — <span className="italic text-sage">secure & synced.</span>
          </h1>

          <p className="text-[17px] md:text-[20px] text-medium mb-10 leading-relaxed">
            Track symptoms, count kicks, pack your hospital bag, and monitor blood pressure.
            <strong className="text-charcoal font-semibold"> Core features free. AI-powered tools included.</strong>
          </p>

          {/* Action CTAs: Pixel-perfect aligned button row + clean sub-row */}
          <div className="flex flex-col items-start gap-3.5 w-full">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full sm:w-auto">
              {getPlatform() === 'ios' && !user ? (
                <>
                  <button
                    type="button"
                    onClick={handleAppleSignIn}
                    disabled={isLoggingIn}
                    className="group relative inline-flex items-center justify-center gap-2.5 h-[52px] px-7 bg-[#1C1C1E] hover:bg-black text-white rounded-full font-semibold text-[15.5px] transition-all hover:-translate-y-0.5 shadow-md hover:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.35)] w-full sm:w-auto disabled:opacity-70 cursor-pointer shrink-0"
                  >
                    {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <AppleIcon className="w-5 h-5 text-white" />}
                    <span>Continue with Apple</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isLoggingIn}
                    className="group relative inline-flex items-center justify-center gap-2.5 h-[52px] px-7 bg-white border border-border/90 text-charcoal rounded-full font-semibold text-[15.5px] transition-all hover:bg-cream hover:-translate-y-0.5 shadow-sm w-full sm:w-auto disabled:opacity-70 cursor-pointer shrink-0"
                  >
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4" />
                    <span>Continue with Google</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleStart}
                    disabled={isLoggingIn}
                    className="group relative inline-flex items-center justify-center gap-2.5 h-[52px] px-7 bg-sage hover:bg-sage-dark text-white rounded-full font-semibold text-[15.5px] transition-all hover:-translate-y-0.5 shadow-md hover:shadow-[0_8px_20px_-6px_rgba(122,158,135,0.45)] w-full sm:w-auto disabled:opacity-70 cursor-pointer shrink-0"
                  >
                    {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                    {!isLoggedInAndSetup && !isLoggedInNeedsSetup && !isLoggingIn && (
                      <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4 bg-white rounded-full p-0.5" />
                    )}
                    <span>
                      {isLoggingIn
                        ? "Connecting..."
                        : (isLoggedInAndSetup || (isNativeApp() && state.isSetup))
                        ? "Go to Dashboard" 
                        : isLoggedInNeedsSetup 
                        ? "Complete Your Pregnancy Setup" 
                        : "Start Tracking with Google"}
                    </span>
                    {!isLoggingIn && <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
                  </button>

                  {!user && isApple && (
                    <button
                      type="button"
                      onClick={handleAppleSignIn}
                      disabled={isLoggingIn}
                      className="group relative inline-flex items-center justify-center gap-2.5 h-[52px] px-7 bg-[#1C1C1E] hover:bg-black text-white rounded-full font-semibold text-[15.5px] transition-all hover:-translate-y-0.5 shadow-md hover:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.35)] w-full sm:w-auto disabled:opacity-70 cursor-pointer shrink-0"
                    >
                      {isLoggingIn ? <Loader2 className="w-5 h-5 animate-spin" /> : <AppleIcon className="w-5 h-5 text-white" />}
                      <span>Continue with Apple</span>
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Clean Sub-Row: Guest Access & See How it Works */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              {isLoggedInNeedsSetup && (
                <div className="text-[13.5px] text-sage-dark font-medium flex items-center gap-1.5">
                  <span>🌸 Signed in as <strong>{user?.displayName || user?.email}</strong>. Ready to set up your plan.</span>
                </div>
              )}

              {isNativeApp() && !user && (
                <button
                  type="button"
                  onClick={() => {
                    if (state.isSetup) {
                      navigate('/dashboard');
                    } else {
                      navigate('/setup');
                    }
                  }}
                  className="text-[14px] text-sage-dark font-medium underline hover:text-charcoal transition-colors cursor-pointer"
                >
                  {state.isSetup ? "Open Dashboard (Offline) →" : "Continue without Google account →"}
                </button>
              )}

              <a 
                href="#how-it-works" 
                className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-charcoal/70 hover:text-sage-dark transition-colors py-1 cursor-pointer group"
              >
                <span>See how it works</span>
                <span className="text-sage group-hover:translate-y-0.5 transition-transform font-bold">↓</span>
              </a>
            </div>
          </div>
        </div>

        {/* Right Side: Rotating Logo + Orbital Rings + Interactive Feature Satellites */}
        <div className="flex-1 relative w-full max-w-[520px] aspect-square flex items-center justify-center mt-10 md:mt-0 select-none">
          {/* Ambient Diffuse Glow */}
          <div className="absolute inset-0 bg-sage-pale/70 dark:bg-sage/10 rounded-full filter blur-[90px] pointer-events-none" />

          {/* Outer Protective Orbital Ring (The Womb / Maternal Care) */}
          <div
            className="absolute w-[340px] h-[340px] md:w-[460px] md:h-[460px] border-2 border-sage/35 dark:border-sage/20 rounded-full animate-[spin_28s_linear_infinite]"
            style={{ borderRadius: '62% 38% 40% 60% / 58% 42% 58% 42%' }}
          >
            {/* Glowing baby telemetry satellite */}
            <div className="absolute top-[-6px] left-1/2 w-4 h-4 bg-blush rounded-full -translate-x-1/2 shadow-[0_0_15px_rgba(242,166,166,0.9)] border-2 border-white" />
          </div>

          {/* Middle Ring (Mama's embrace) */}
          <div
            className="absolute w-[300px] h-[300px] md:w-[400px] md:h-[400px] border-[2.5px] border-blush/40 dark:border-blush/25 rounded-full animate-[spin_22s_linear_infinite_reverse]"
            style={{ borderRadius: '42% 58% 68% 32% / 44% 56% 44% 56%' }}
          />

          {/* Inner Orbit (Fetal rhythm) */}
          <div
            className="absolute w-[260px] h-[260px] md:w-[340px] md:h-[340px] border-2 border-gold/35 dark:border-gold/20 rounded-full animate-[spin_16s_linear_infinite]"
            style={{ borderRadius: '54% 46% 36% 64% / 64% 36% 64% 36%' }}
          />

          {/* Center Rotating Core: Finalized Protected Logo */}
          <div className="relative w-44 h-44 md:w-56 md:h-56 bg-white/85 dark:bg-[#1B2936]/85 backdrop-blur-md rounded-full shadow-[0_12px_45px_rgba(107,146,120,0.18)] flex items-center justify-center border border-white/70 dark:border-white/10 z-10 transition-transform duration-500 hover:scale-105">
            <img
              src="/logo.png"
              alt="Our Pregnancy Logo"
              className="w-32 h-32 md:w-40 md:h-40 object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>

          {/* Floating Interactive Feature Satellites (100% Vector-Sharp 4K Badges) */}
          {/* Satellite 1: AI Food Scanner Preview (Top Left) */}
          <div className="absolute -top-2 left-0 md:top-2 md:-left-4 z-20 animate-in fade-in slide-in-from-top-3 duration-700">
            <a
              href="#interactive-showcase"
              onClick={() => setActiveShowcaseTab('food')}
              className="flex items-center gap-2.5 p-2.5 pr-3.5 bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md rounded-2xl border border-border/80 dark:border-border/30 shadow-lg hover:scale-105 transition-all duration-200 group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                <Camera className="w-4 h-4" />
              </div>
              <div className="text-left">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Food Safety
                </span>
                <div className="text-[12px] font-bold text-charcoal dark:text-cream leading-tight">Verified Safe ✓</div>
              </div>
            </a>
          </div>

          {/* Satellite 2: Week 12 Telemetry & Fetal Heartbeat (Top Right) */}
          <div className="absolute top-2 -right-2 md:top-8 md:-right-6 z-20 animate-in fade-in slide-in-from-right-3 duration-700">
            <a
              href="#interactive-showcase"
              onClick={() => setActiveShowcaseTab('timeline')}
              className="flex items-center gap-2.5 p-2.5 px-3.5 bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md rounded-2xl border border-border/80 dark:border-border/30 shadow-lg hover:scale-105 transition-all duration-200 cursor-pointer text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-blush/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <Heart className="w-4 h-4 fill-rose-500/30 text-rose-500 animate-pulse" />
              </div>
              <div>
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-charcoal/50 dark:text-stone-300">Week 12 Telemetry</span>
                <div className="text-[12.5px] font-bold text-charcoal dark:text-cream leading-tight">154 bpm Heartbeat</div>
              </div>
            </a>
          </div>

          {/* Satellite 3: Nighttime AI Reassurance (Bottom Left) */}
          <div className="absolute bottom-4 -left-2 md:bottom-6 md:-left-6 z-20 animate-in fade-in slide-in-from-left-3 duration-700">
            <a
              href="#interactive-showcase"
              onClick={() => setActiveShowcaseTab('reassurance')}
              className="flex items-center gap-2.5 p-2.5 pr-3.5 bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md rounded-2xl border border-border/80 dark:border-border/30 shadow-lg hover:scale-105 transition-all duration-200 cursor-pointer text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                <Sparkles className="w-4 h-4 text-amber-500" />
              </div>
              <div>
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-500" /> 24/7 Doula AI
                </span>
                <div className="text-[12px] font-bold text-charcoal dark:text-cream leading-tight">Instant Reassurance</div>
              </div>
            </a>
          </div>

          {/* Satellite 4: Partner Sync & Kick Counter (Bottom Right) */}
          <div className="absolute -bottom-3 right-0 md:bottom-2 md:-right-4 z-20 animate-in fade-in slide-in-from-bottom-3 duration-700">
            <a
              href="#interactive-showcase"
              onClick={() => setActiveShowcaseTab('partner')}
              className="flex items-center gap-2.5 p-2.5 pr-3.5 bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md rounded-2xl border border-border/80 dark:border-border/30 shadow-lg hover:scale-105 transition-all duration-200 cursor-pointer text-left"
            >
              <div className="w-9 h-9 rounded-xl bg-sage-pale/90 dark:bg-sage/20 border border-sage/30 flex items-center justify-center text-sage-dark dark:text-sage shrink-0">
                <Baby className="w-4 h-4 text-sage" />
              </div>
              <div>
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-sage-dark dark:text-sage flex items-center gap-1">
                  <Baby className="w-3 h-3 text-sage" /> Partner Sync
                </span>
                <div className="text-[12px] font-bold text-charcoal dark:text-cream leading-tight">Shared Journey Live</div>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* Trust Bar */}
      <section className="border-y border-border bg-white px-6 py-6">
        <div className="max-w-[1200px] mx-auto flex flex-wrap justify-center gap-x-8 gap-y-4">
          {[
            { icon: <MapPin className="w-5 h-5 text-sage" />, text: "Made for expectant mothers" },
            { icon: <ShieldCheck className="w-5 h-5 text-sage" />, text: "Your data is private & secure" },
            { icon: <Coins className="w-5 h-5 text-sage" />, text: "Core features are free" },
            { icon: <WifiOff className="w-5 h-5 text-sage" />, text: "Works offline via PWA" }
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2 text-[14px] font-semibold text-charcoal">
              {item.icon}
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Flowchart Section */}
      <section id="how-it-works" className="bg-sage-pale/20 pt-14 md:pt-16 pb-12 md:pb-14 px-6 overflow-hidden">
        <div className="max-w-[1140px] mx-auto">
          <div className="text-center mb-12 md:mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sage-pale text-[12px] font-bold text-sage uppercase tracking-wider mb-4 border border-sage/20">
              <Sparkles size={14} /> Step-by-Step Experience
            </div>
            <h2 className="font-serif text-3xl md:text-4xl text-charcoal mb-4">How <span className="notranslate">Our Pregnancy</span> Works</h2>
            <p className="text-medium text-[16px] max-w-2xl mx-auto">From zero-setup privacy and government financial entitlements to 24/7 AI prenatal care — here is how your journey unfolds.</p>
          </div>

          <div className="relative mt-8">
            {/* Connecting Line (Desktop) */}
            <div className="hidden md:block absolute top-[48px] left-[10%] right-[10%] h-[2px] bg-gradient-to-r from-sage-pale via-sage-light to-gold/40" />

            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-6 relative z-10">
              {[
                {
                  step: "1",
                  tag: "Free Forever",
                  tagClass: "bg-sage-pale text-sage border-sage/20",
                  title: "Private Onboarding",
                  desc: "Enter your due date or LMP to calculate your personalized weekly timeline immediately. No account required, 100% offline-first.",
                  icon: <Calendar className="w-6 h-6 text-sage" />
                },
                {
                  step: "2",
                  tag: "Free Forever",
                  tagClass: "bg-sage-pale text-sage border-sage/20",
                  title: "Track Vitals & Safety",
                  desc: "Log fetal kick counts, timed contractions, and blood pressure with preeclampsia warning alerts stored securely on your phone.",
                  icon: <Activity className="w-6 h-6 text-sage" />
                },
                {
                  step: "3",
                  tag: "Govt. & Legal Aid",
                  tagClass: "bg-sage-pale text-sage border-sage/20",
                  title: "Schemes & Rights",
                  desc: "Unlock ₹5,000–₹11,000+ through PMMVY, JSY & state maternity kits. Understand statutory 26-week paid leave & job protections under the Maternity Benefit Act.",
                  icon: <Landmark className="w-6 h-6 text-sage" />
                },
                {
                  step: "4",
                  tag: "⭐ Pro Plan",
                  tagClass: "bg-gold/15 text-gold border-gold/30 font-extrabold",
                  title: "AI Prenatal Care",
                  desc: "Put a 24/7 AI maternal wellness companion in your pocket. Scan Indian meal safety, organize visit notes, and export printable pregnancy summaries.",
                  icon: <Sparkles className="w-6 h-6 text-gold" />
                }
              ].map((item, i) => (
                <div key={i} className="flex flex-col items-center text-center relative group">
                  {/* Connecting Line (Mobile) */}
                  {i !== 3 && <div className="md:hidden absolute top-[100px] bottom-[-48px] left-1/2 w-[2px] -translate-x-1/2 bg-sage-pale z-[-1]" />}

                  <div className="w-24 h-24 rounded-full bg-white border-[4px] border-cream shadow-[0_8px_30px_rgba(107,146,120,0.12)] flex flex-col items-center justify-center mb-5 relative group-hover:-translate-y-2 group-hover:shadow-[0_15px_40px_rgba(107,146,120,0.2)] transition-all duration-400">
                    <span className="text-[10px] font-bold text-sage/70 uppercase tracking-widest absolute top-3">Step {item.step}</span>
                    <div className="mt-4 group-hover:scale-110 transition-transform duration-400">{item.icon}</div>
                  </div>
                  <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full border mb-2 ${item.tagClass}`}>
                    {item.tag}
                  </span>
                  <h3 className="font-bold text-[17px] text-charcoal mb-2">{item.title}</h3>
                  <p className="text-[13.5px] text-medium leading-relaxed max-w-[240px]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Premium Value Callout / Conversion Card */}
          <div className="mt-12 md:mt-14 bg-white border border-sage/30 rounded-[24px] p-6 md:p-8 shadow-md relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-sage-pale/30 via-gold/5 to-transparent rounded-full filter blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 lg:gap-10">
              <div className="flex-1 min-w-0">
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-gold/15 text-gold text-[11px] font-bold uppercase tracking-wider mb-2.5 border border-gold/25">
                  <Sparkles size={13} className="text-gold" /> Why Upgrade to Pro Plan?
                </div>
                <h3 className="font-serif text-2xl md:text-[26px] font-bold text-charcoal mb-2.5 leading-snug">
                  Essential tracking is free. AI maternal wellness is your superpower.
                </h3>
                <p className="text-medium text-[14px] leading-relaxed mb-4 max-w-3xl">
                  While daily kick tracking and government scheme navigators are free forever, Pro Plan gives you an on-demand 24/7 maternal wellness companion whenever questions arise — day or night.
                </p>
                <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] font-semibold text-charcoal">
                  <div className="inline-flex items-center gap-2 bg-cream/70 px-3.5 py-2.5 rounded-xl border border-border whitespace-nowrap">
                    <CheckCircle2 size={15} className="text-sage shrink-0" />
                    <span>24/7 AI Wellness Chat</span>
                  </div>
                  <div className="inline-flex items-center gap-2 bg-cream/70 px-3.5 py-2.5 rounded-xl border border-border whitespace-nowrap">
                    <CheckCircle2 size={15} className="text-sage shrink-0" />
                    <span>AI Food &amp; Note Organizer</span>
                  </div>
                  <div className="inline-flex items-center gap-2 bg-cream/70 px-3.5 py-2.5 rounded-xl border border-border whitespace-nowrap">
                    <CheckCircle2 size={15} className="text-sage shrink-0" />
                    <span>Printable Pregnancy Summary</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 w-full lg:w-auto shrink-0">
                <a
                  href="#pricing"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-sage text-white font-bold text-[14px] hover:bg-sage-dark shadow-sm hover:shadow-md transition-all active:scale-98 text-center"
                >
                  <span>Explore Premium Plans</span>
                  <ArrowRight size={15} />
                </a>
                {!__NATIVE_MOBILE__ && (
                  <div className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sage-pale/60 text-sage-dark text-[11.5px] font-bold border border-sage/25 text-center">
                    <span>Use code <span className="font-extrabold text-charcoal bg-white/70 px-1.5 py-0.5 rounded">OPIN30</span> for 30 days free</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Divider */}
      <div className="max-w-[1200px] mx-auto px-6 flex items-center justify-center py-4">
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
        <span className="mx-4 px-3.5 py-1 rounded-full bg-sage-pale/80 dark:bg-sage/15 border border-sage/30 dark:border-sage/40 text-sage-dark dark:text-sage font-bold text-[11px] tracking-[2.5px] uppercase shadow-3xs select-none">
          Interactive Studio
        </span>
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      {/* Interactive Visual Feature Showcase (Visual Images & Real Scenarios) */}
      <section id="interactive-showcase" className="max-w-[1140px] mx-auto px-6 pt-6 pb-10">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-pale text-[11px] font-bold text-sage-dark uppercase tracking-wider mb-3 border border-sage/25">
            <Sparkles size={13} /> Visual Interactive Studio
          </div>
          <h2 className="font-serif text-3xl md:text-4xl text-charcoal dark:text-cream mb-3 leading-tight">
            See <span className="notranslate">Our Pregnancy</span> in Action
          </h2>
          <p className="text-medium text-[15px] max-w-xl mx-auto">
            Experience our AI meal nutrition guide, nighttime reassurance, and shared parental timeline with high-resolution visual previews.
          </p>

          {/* Interactive Navigation Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-6">
            {[
              { id: 'food', label: 'AI Food Scanner', icon: Camera },
              { id: 'reassurance', label: 'Nighttime AI Doula', icon: Sparkles },
              { id: 'partner', label: 'Private Partner Sync', icon: Baby },
              { id: 'timeline', label: 'Mobile Companion App', icon: Smartphone }
            ].map(tab => {
              const TabIcon = tab.icon;
              const isSelected = activeShowcaseTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveShowcaseTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold transition-all cursor-pointer shadow-3xs
                    ${isSelected
                      ? 'bg-sage text-white shadow-md'
                      : 'bg-white dark:bg-[#1B2936] text-charcoal/70 dark:text-cream/80 border border-border/80 hover:bg-sage-pale/40'}`}
                >
                  <TabIcon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Interactive Visual Card: 100% Identical Box Size Across All 4 Tabs, Zero Black Backgrounds, Real Mobile Screenshots */}
        <div className="bg-white dark:bg-[#1B2936] border border-border/80 dark:border-border/25 rounded-3xl p-6 md:p-8 shadow-xl overflow-hidden transition-all duration-300 min-h-[640px] flex flex-col justify-center">
          {activeShowcaseTab === 'food' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in duration-300 w-full">
              <div className="lg:col-span-5 space-y-4 text-left">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-sage-dark bg-sage-pale px-2.5 py-1 rounded-full border border-sage/25">
                  AI Computer Vision
                </span>
                <h3 className="font-serif text-2xl md:text-3xl font-bold text-charcoal dark:text-cream leading-tight">
                  Instant Ingredient &amp; Food Safety Verification
                </h3>
                <p className="text-[14px] text-charcoal/75 dark:text-cream/80 leading-relaxed">
                  Snap any home dish, takeout, or street food. Our AI validates unpasteurized dairy, raw herbs, and unsafe spices tailored for Indian &amp; international pregnancy dietary guidelines.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <CheckCircle2 className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Pasteurized Paneer &amp; Dal</strong> — Rich in maternal protein and safe across all trimesters.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <ShieldCheck className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Street Food &amp; Buffet Check</strong> — Flags unpasteurized dairy, raw sprouts, or excessive fenugreek.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Camera className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>100% On-Device AI</strong> — Instant camera scanning with FOGSI &amp; ACOG safety clearance scores.</span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-7 flex justify-center items-center py-4">
                <div className="relative">
                  {/* Subtle Background Glow */}
                  <div className="absolute inset-0 bg-sage-pale/70 dark:bg-sage/15 rounded-full filter blur-3xl -z-10" />

                  {/* Modern Smartphone Bezel Frame */}
                  <div className="w-[280px] sm:w-[310px] bg-[#1E293B] rounded-[48px] p-3 shadow-2xl border-4 border-slate-700/80 relative">
                    {/* Punch-hole / Dynamic Island Camera */}
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full flex items-center justify-center gap-2 z-20">
                      <div className="w-2.5 h-2.5 bg-[#1a2332] rounded-full" />
                      <div className="w-2 h-2 bg-[#2d3b4f] rounded-full" />
                    </div>

                    {/* Real High-Resolution Screen Capture: In-App Food Scanner */}
                    <div className="rounded-[38px] overflow-hidden bg-cream dark:bg-[#1B2936] aspect-[9/19.5] relative shadow-inner">
                      <img
                        src="/showcase/app_screen_food_scanner.png"
                        alt="Our Pregnancy Mobile Food Scanner"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  {/* Floating Highlights around the Device */}
                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute -bottom-2 -left-6 z-20">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">🥗 Instant Food Analysis</span>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute top-10 -right-6 z-20">
                    <span className="text-[13px]">✓</span>
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">100% Pregnancy Safe</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeShowcaseTab === 'reassurance' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in duration-300 w-full">
              <div className="lg:col-span-5 space-y-4 text-left">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-500/15 px-2.5 py-1 rounded-full border border-amber-500/25">
                  24/7 Maternal AI Intelligence
                </span>
                <h3 className="font-serif text-2xl md:text-3xl font-bold text-charcoal dark:text-cream leading-tight">
                  Midnight Reassurance When Doctors Are Offline
                </h3>
                <p className="text-[14px] text-charcoal/75 dark:text-cream/80 leading-relaxed">
                  Experiencing late-night pelvic pressure or unfamiliar flutter? Get medically grounded explanations trained on ACOG protocols without doom-scrolling search engines.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                    <span><strong>24/7 Clinical AI Doula</strong> — Answers midnight queries on kicks, cramps, and safe positions.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <ShieldCheck className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>ACOG &amp; FOGSI Grounded</strong> — Medically verified clinical reassurance without panic or ads.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Lock className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>100% Private &amp; Confidential</strong> — Zero data sharing or advertising; safe maternal space.</span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-7 flex justify-center items-center py-4">
                <div className="relative">
                  {/* Subtle Background Glow */}
                  <div className="absolute inset-0 bg-amber-500/10 rounded-full filter blur-3xl -z-10" />

                  {/* Modern Smartphone Bezel Frame */}
                  <div className="w-[280px] sm:w-[310px] bg-[#1E293B] rounded-[48px] p-3 shadow-2xl border-4 border-slate-700/80 relative">
                    {/* Punch-hole / Dynamic Island Camera */}
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full flex items-center justify-center gap-2 z-20">
                      <div className="w-2.5 h-2.5 bg-[#1a2332] rounded-full" />
                      <div className="w-2 h-2 bg-[#2d3b4f] rounded-full" />
                    </div>

                    {/* Real High-Resolution Screen Capture: Smart AI Assistant Chat */}
                    <div className="rounded-[38px] overflow-hidden bg-cream dark:bg-[#1B2936] aspect-[9/19.5] relative shadow-inner">
                      <img
                        src="/showcase/app_screen_ai_doula.png"
                        alt="Our Pregnancy Smart AI Assistant"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  {/* Floating Highlights around the Device */}
                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute -bottom-2 -left-6 z-20">
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">🌸 24/7 Empathetic Doula</span>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute top-10 -right-6 z-20">
                    <span className="text-[13px]">🛡️</span>
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">ACOG &amp; FOGSI Aligned</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeShowcaseTab === 'partner' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in duration-300 w-full">
              <div className="lg:col-span-5 space-y-4 text-left">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-sage-dark bg-sage-pale px-2.5 py-1 rounded-full border border-sage/25">
                  Private Cloud Sync
                </span>
                <h3 className="font-serif text-2xl md:text-3xl font-bold text-charcoal dark:text-cream leading-tight">
                  Keep Your Partner Informed in Real Time
                </h3>
                <p className="text-[14px] text-charcoal/75 dark:text-cream/80 leading-relaxed">
                  Both parents stay connected without nagging. When mama logs kicks, hospital bag items, or clinical reminders, the partner receives instant notification and proactive tips on how to assist.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Activity className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Real-Time Sync</strong> — Baby kicks, vitals, and labor timer updates sync instantly across phones.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Calendar className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Clinical Care Roadmap</strong> — Hospital ultrasound dates, doctor visits, and lab checkups.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Baby className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Joint Labor Preparation</strong> — Shared hospital bag packing and birth preferences.</span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-7 flex justify-center items-center py-4">
                <div className="relative">
                  {/* Subtle Background Glow */}
                  <div className="absolute inset-0 bg-sage-pale/70 dark:bg-sage/15 rounded-full filter blur-3xl -z-10" />

                  {/* Modern Smartphone Bezel Frame */}
                  <div className="w-[280px] sm:w-[310px] bg-[#1E293B] rounded-[48px] p-3 shadow-2xl border-4 border-slate-700/80 relative">
                    {/* Punch-hole / Dynamic Island Camera */}
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full flex items-center justify-center gap-2 z-20">
                      <div className="w-2.5 h-2.5 bg-[#1a2332] rounded-full" />
                      <div className="w-2 h-2 bg-[#2d3b4f] rounded-full" />
                    </div>

                    {/* Real High-Resolution Screen Capture: Care Roadmap & Sync */}
                    <div className="rounded-[38px] overflow-hidden bg-cream dark:bg-[#1B2936] aspect-[9/19.5] relative shadow-inner">
                      <img
                        src="/showcase/app_screen_care_roadmap.png"
                        alt="Our Pregnancy Care Roadmap and Sync"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  {/* Floating Highlights around the Device */}
                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute -bottom-2 -left-6 z-20">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">⚡ Two Phones • Live Sync</span>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute top-10 -right-6 z-20">
                    <span className="text-[13px]">📋</span>
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">Clinical Care Roadmap</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeShowcaseTab === 'timeline' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in duration-300 w-full">
              <div className="lg:col-span-5 space-y-4 text-left">
                <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-sage-dark bg-sage-pale px-2.5 py-1 rounded-full border border-sage/25">
                  Mobile Companion App
                </span>
                <h3 className="font-serif text-2xl md:text-3xl font-bold text-charcoal dark:text-cream leading-tight">
                  Your Entire Pregnancy Journey, Right in Your Hand
                </h3>
                <p className="text-[14px] text-charcoal/75 dark:text-cream/80 leading-relaxed">
                  Designed for real maternal moments. Log baby kicks with a single gentle tap, verify food safety while dining out, and keep ultrasounds and symptoms private with biometric lock—even completely offline.
                </p>
                <div className="pt-2 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <WifiOff className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>100% Offline Ready</strong> — Never loses your data, even in clinic waiting rooms or flight mode.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <ShieldCheck className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>Biometric Privacy</strong> — Ultra-private Face ID &amp; Fingerprint lock for sensitive medical records.</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-sage-pale/40 dark:bg-sage/10 border border-sage/20 text-[12.5px] font-medium text-charcoal dark:text-cream">
                    <Activity className="w-4 h-4 text-sage shrink-0" />
                    <span><strong>1-Tap Kick &amp; Contraction Timer</strong> — Fast haptic feedback so you can log without looking away.</span>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-7 flex justify-center items-center py-4">
                <div className="relative">
                  {/* Subtle Background Glow */}
                  <div className="absolute inset-0 bg-sage-pale/70 dark:bg-sage/15 rounded-full filter blur-3xl -z-10" />

                  {/* Modern Smartphone Bezel Frame */}
                  <div className="w-[280px] sm:w-[310px] bg-[#1E293B] rounded-[48px] p-3 shadow-2xl border-4 border-slate-700/80 relative">
                    {/* Punch-hole / Dynamic Island Camera */}
                    <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black rounded-full flex items-center justify-center gap-2 z-20">
                      <div className="w-2.5 h-2.5 bg-[#1a2332] rounded-full" />
                      <div className="w-2 h-2 bg-[#2d3b4f] rounded-full" />
                    </div>

                    {/* Real High-Resolution Screen Capture: Today Maternal Dashboard */}
                    <div className="rounded-[38px] overflow-hidden bg-cream dark:bg-[#1B2936] aspect-[9/19.5] relative shadow-inner">
                      <img
                        src="/showcase/app_screen_today_dashboard.png"
                        alt="Our Pregnancy Mobile App Dashboard"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                  </div>

                  {/* Floating Highlights around the Device */}
                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute -bottom-2 -left-6 z-20">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">⚡ Works 100% Offline</span>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1B2936]/95 backdrop-blur-md border border-border/80 shadow-lg absolute top-10 -right-6 z-20">
                    <span className="text-[13px]">👣</span>
                    <span className="text-[11px] font-bold text-charcoal dark:text-cream">1-Tap Kick Logger</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Section Divider */}
      <div className="max-w-[1200px] mx-auto px-6 flex items-center justify-center py-4">
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
        <span className="mx-4 px-3.5 py-1 rounded-full bg-sage-pale/80 dark:bg-sage/15 border border-sage/30 dark:border-sage/40 text-sage-dark dark:text-sage font-bold text-[11px] tracking-[2.5px] uppercase shadow-3xs select-none">
          Toolkit
        </span>
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      {/* Features Bento Grid */}
      <section id="features" className="max-w-[1140px] mx-auto px-6 pt-6 md:pt-8 pb-12 md:pb-16">
        <div className="text-center mb-10 md:mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-pale text-[11px] font-bold text-sage uppercase tracking-wider mb-3 border border-sage/20">
            <Sparkles size={13} /> Comprehensive Toolkit
          </div>
          <h2 className="font-serif text-3xl md:text-4xl text-charcoal mb-3 leading-tight">Everything you need,<br />beautifully organized.</h2>
          <p className="text-medium text-[15px] max-w-xl mx-auto">
            From essential free daily trackers to medical-grade AI intelligence — explore our complete suite of clinical pregnancy tools.
          </p>
        </div>

        <div className="space-y-4">
          {/* Row 1: Two Flagship AI Cards (2-col + 1-col) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Feature 1: AI Food Scanner (2-col) */}
            <div className="md:col-span-2 bg-gradient-to-br from-cream to-white border border-border rounded-2xl p-6 md:p-7 flex flex-col md:flex-row gap-6 hover:shadow-lg transition-all duration-300">
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-sage-pale flex items-center justify-center text-sage shrink-0">
                      <Camera size={20} />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/15 px-2 py-0.5 rounded-full border border-gold/30">
                        Pro
                      </span>
                      <h3 className="font-serif text-[20px] md:text-[22px] font-bold text-charcoal leading-tight mt-0.5">
                        AI Food Safety Scanner
                      </h3>
                    </div>
                  </div>
                  <p className="text-[13.5px] text-medium leading-relaxed mb-4">
                    Snap any street food, unfamiliar herb, or curry for immediate clinical verification against pregnancy food safety guidelines.
                  </p>
                  <ul className="space-y-1.5 text-[13px] text-charcoal font-medium">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-sage shrink-0" />
                      <span>Detects harmful bacteria, raw dairy & unsafe spices</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-sage shrink-0" />
                      <span>Tailored for Indian street foods & regional cuisines</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-sage shrink-0" />
                      <span>Trimester-specific safety flags & healthy swaps</span>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="w-full md:w-[210px] lg:w-[240px] min-h-[170px] md:min-h-full rounded-xl overflow-hidden relative bg-sage-pale/30 shrink-0">
                <img src="/food_scanner_updated_1779026987896.webp" alt="Food Scanner UI" className="w-full h-full object-cover" />
              </div>
            </div>

            {/* Feature 2: AI Medical Report & Ultrasound Analyzer (1-col) */}
            <div className="bg-gradient-to-br from-white to-gold-pale/20 border border-gold/30 rounded-2xl p-6 md:p-7 flex flex-col justify-between hover:shadow-lg transition-all duration-300">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-gold-pale flex items-center justify-center text-gold">
                    <FileText size={20} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/15 px-2 py-0.5 rounded-full border border-gold/30">
                    Pro
                  </span>
                </div>
                <h3 className="font-serif text-[19px] md:text-[20px] font-bold text-charcoal mb-2">
                  Personal Note &amp; Visit Organizer
                </h3>
                <p className="text-[13px] text-medium leading-relaxed mb-4">
                  Save your prenatal visit notes, milestone checklists, and reference documents with clear, reassuring plain-language summaries.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-semibold text-charcoal pt-2 border-t border-gold/20">
                <span className="bg-white/80 p-1.5 rounded-lg border border-border">Milestones</span>
                <span className="bg-white/80 p-1.5 rounded-lg border border-border">Visit Notes</span>
                <span className="bg-white/80 p-1.5 rounded-lg border border-border">Questions</span>
              </div>
            </div>
          </div>

          {/* Row 2: Three High-Value Supporting Tools (3 columns) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Ask OPIN 24/7 AI */}
            <div className="bg-white border border-border rounded-2xl p-5 md:p-6 hover:shadow-md transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-gold-pale flex items-center justify-center text-gold">
                    <Bot size={18} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/15 px-2 py-0.5 rounded-full border border-gold/30">
                    Pro
                  </span>
                </div>
                <h4 className="font-bold text-[16px] text-charcoal mb-1.5">Ask OPIN 24/7 AI</h4>
                <p className="text-[13px] text-medium leading-relaxed">
                  Empathetic, instant wellness guidance for trimester questions, nutrition, rest, and preparing for upcoming checkups.
                </p>
              </div>
            </div>

            {/* Card 2: Personal Pregnancy Summary PDF */}
            <div className="bg-white border border-border rounded-2xl p-5 md:p-6 hover:shadow-md transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-gold-pale flex items-center justify-center text-gold">
                    <Stethoscope size={18} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/15 px-2 py-0.5 rounded-full border border-gold/30">
                    Pro
                  </span>
                </div>
                <h4 className="font-bold text-[16px] text-charcoal mb-1.5">Printable Pregnancy Summary</h4>
                <p className="text-[13px] text-medium leading-relaxed">
                  Export your pregnancy timeline, kick logs, checklists, and birth preferences into a clean printable PDF summary.
                </p>
              </div>
            </div>

            {/* Card 3: Real-Time Partner Sync */}
            <div className="bg-white border border-border rounded-2xl p-5 md:p-6 hover:shadow-md transition-all duration-300 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-9 h-9 rounded-xl bg-gold-pale flex items-center justify-center text-gold">
                    <Cloud size={18} />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gold bg-gold/15 px-2 py-0.5 rounded-full border border-gold/30">
                    Pro
                  </span>
                </div>
                <h4 className="font-bold text-[16px] text-charcoal mb-1.5">Real-Time Partner Sync</h4>
                <p className="text-[13px] text-medium leading-relaxed">
                  Share kicks, milestones, and emergency contraction alerts with your partner in real time via private WebRTC sync.
                </p>
              </div>
            </div>
          </div>

          {/* Row 3: Essential Free Daily Trackers (4 compact columns) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            {/* Small 1: Contraction Timer */}
            <div className="bg-white border border-border rounded-xl p-4 hover:shadow-sm transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-sage-pale flex items-center justify-center text-sage">
                  <Timer size={15} />
                </div>
                <span className="text-[9.5px] font-semibold text-medium bg-cream px-1.5 py-0.5 rounded border border-border">
                  Free
                </span>
              </div>
              <h5 className="font-bold text-[14px] text-charcoal mb-1">Contraction Timer</h5>
              <p className="text-[12px] text-medium leading-snug">
                Clinical 5-1-1 hospital departure rule calculated automatically.
              </p>
            </div>

            {/* Small 2: Kick & BP Vitals */}
            <div className="bg-white border border-border rounded-xl p-4 hover:shadow-sm transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-blush-pale flex items-center justify-center text-blush">
                  <Heart size={15} />
                </div>
                <span className="text-[9.5px] font-semibold text-medium bg-cream px-1.5 py-0.5 rounded border border-border">
                  Free
                </span>
              </div>
              <h5 className="font-bold text-[14px] text-charcoal mb-1">Kick & BP Vitals</h5>
              <p className="text-[12px] text-medium leading-snug">
                Daily movement alerts with preeclampsia blood pressure thresholds.
              </p>
            </div>

            {/* Small 3: Birth Plan & Checklists */}
            <div className="bg-white border border-border rounded-xl p-4 hover:shadow-sm transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-sage-pale flex items-center justify-center text-sage">
                  <ClipboardList size={15} />
                </div>
                <span className="text-[9.5px] font-semibold text-medium bg-cream px-1.5 py-0.5 rounded border border-border">
                  Free
                </span>
              </div>
              <h5 className="font-bold text-[14px] text-charcoal mb-1">Birth Plan & Bag List</h5>
              <p className="text-[12px] text-medium leading-snug">
                Labor preferences builder and printable hospital bag checklists.
              </p>
            </div>

            {/* Small 4: Postpartum & Early Parenthood */}
            <div className="bg-white border border-border rounded-xl p-4 hover:shadow-sm transition-all">
              <div className="flex items-center justify-between mb-2">
                <div className="w-7 h-7 rounded-lg bg-blush-pale flex items-center justify-center text-blush">
                  <Baby size={15} />
                </div>
                <span className="text-[9.5px] font-semibold text-medium bg-cream px-1.5 py-0.5 rounded border border-border">
                  Free
                </span>
              </div>
              <h5 className="font-bold text-[14px] text-charcoal mb-1">Postpartum Care</h5>
              <p className="text-[12px] text-medium leading-snug">
                Pelvic recovery, lochia tracking, and newborn feeding guides.
              </p>
            </div>
          </div>
        </div>

        {/* Compact Section Conversion Strip */}
        <div className="mt-8 bg-gradient-to-r from-cream via-white to-cream border border-sage/30 rounded-2xl p-5 md:p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-center md:text-left">
            <div className="w-9 h-9 rounded-full bg-sage-pale flex items-center justify-center text-sage shrink-0 hidden sm:flex">
              <Sparkles size={16} />
            </div>
            <div>
              <h4 className="font-bold text-[15px] md:text-[16px] text-charcoal">
                Start free today. Upgrade anytime for clinical AI intelligence.
              </h4>
              <p className="text-[13px] text-medium">
                Core trackers are free forever. Pro Plan is just ₹499/month with 50% launch discount.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0 w-full sm:w-auto justify-center">
            <a
              href="#pricing"
              className="px-5 py-2.5 rounded-xl bg-sage text-white font-bold text-[13px] hover:bg-sage-dark transition-all shadow-sm flex items-center gap-1.5"
            >
              <span>Compare Plans</span>
              <ArrowRight size={14} />
            </a>
            <button
              type="button"
              onClick={handleStart}
              className="px-5 py-2.5 rounded-xl border border-border bg-white text-charcoal font-bold text-[13px] hover:bg-cream transition-all shadow-sm"
            >
              Start Free
            </button>
          </div>
        </div>
      </section>

      {/* Localized Section */}
      <section id="localized-care" className="relative bg-sage text-white px-6 py-12 md:py-16 overflow-hidden border-y border-white/20">
        {/* Decorative Background Elements */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
          <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-white/10 blur-[120px]"></div>
          <div className="absolute -bottom-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-charcoal/10 blur-[120px]"></div>
        </div>

        <div className="max-w-[1140px] mx-auto relative z-10">
          <div className="text-center mb-10 md:mb-12">
            <span className="bg-white/20 text-white border border-white/30 px-3.5 py-1 rounded-full text-[12px] font-bold tracking-[2px] uppercase mb-4 inline-block shadow-sm backdrop-blur-md">
              Localized For India
            </span>
            <h2 className="font-serif text-2xl md:text-4xl mb-3">
              Engineered for Indian Pregnancies,<br className="hidden md:inline" /> Not Western Algorithms
            </h2>
            <p className="text-white/90 text-[14.5px] md:text-[16px] max-w-2xl mx-auto font-medium leading-relaxed">
              Western apps don't know what ghee or raw papaya do, or how to claim ₹18,000+ from Indian schemes. We bridge obstetric science with Indian cultural realities.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
            {/* Card 1: Govt Schemes & Legal Rights */}
            <div className="bg-white p-6 rounded-2xl shadow-lg hover:-translate-y-1 transition-all duration-300 text-charcoal border border-white/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <div className="w-11 h-11 bg-blush-pale text-blush rounded-xl flex items-center justify-center text-xl shadow-sm">
                    🏛️
                  </div>
                  <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sage-pale text-sage border border-sage/30 uppercase tracking-wider">
                    Free Plan
                  </span>
                </div>
                <h3 className="font-bold text-[17px] mb-2 text-charcoal">₹5,000–₹18,000+ Schemes & Rights</h3>
                <p className="text-medium text-[13px] leading-relaxed">
                  Central & 36 State/UT cash transfers (PMMVY, JSY, KCR Kit). Generates legal leave notices to protect your 26 weeks of paid salary under the Maternity Benefit Act.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border/60 text-[11.5px] font-semibold text-blush flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0 text-blush" />
                <span>Full 26-week salary legal protection</span>
              </div>
            </div>

            {/* Card 2: 11 Regional Languages & Cultural Care */}
            <div className="bg-white p-6 rounded-2xl shadow-lg hover:-translate-y-1 transition-all duration-300 text-charcoal border border-white/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center text-xl shadow-sm">
                    🌐
                  </div>
                  <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sage-pale text-sage border border-sage/30 uppercase tracking-wider">
                    Free Plan
                  </span>
                </div>
                <h3 className="font-bold text-[17px] mb-2 text-charcoal">11 Regional Indian Languages</h3>
                <p className="text-medium text-[13px] leading-relaxed">
                  Milestones and medical guides in your mother tongue (Hindi, Tamil, Telugu, Marathi, Bengali & more). Includes safe travel guidance for maternal home (mayka) trips and fasting.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border/60 text-[11.5px] font-semibold text-amber-700 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0 text-amber-600" />
                <span>Hindi, Tamil, Telugu, Bengali & more</span>
              </div>
            </div>

            {/* Card 3: Clinical SOS & Partner Emergency */}
            <div className="bg-white p-6 rounded-2xl shadow-lg hover:-translate-y-1 transition-all duration-300 text-charcoal border border-white/50 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <div className="w-11 h-11 bg-gold-pale text-gold rounded-xl flex items-center justify-center text-xl shadow-sm">
                    🚨
                  </div>
                  <span className="inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-sage-pale text-sage border border-sage/30 uppercase tracking-wider">
                    Free Plan
                  </span>
                </div>
                <h3 className="font-bold text-[17px] mb-2 text-charcoal">1-Tap SOS & Partner Alert</h3>
                <p className="text-medium text-[13px] leading-relaxed">
                  Instant 108/112 dispatch while alerting your partner with real-time GPS location and contraction frequency. Includes iCall 24/7 maternal mental health support.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-border/60 text-[11.5px] font-semibold text-gold-dark flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0 text-gold" />
                <span>Real-time partner GPS & SOS alert</span>
              </div>
            </div>
          </div>

          {/* Pre-Pricing Transition Bridge */}
          <div className="mt-8 md:mt-10 w-full bg-white/10 backdrop-blur-md border border-white/30 rounded-2xl p-5 md:p-6 lg:px-8 text-white shadow-md">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div>
                <h4 className="font-serif text-[18px] md:text-[20px] font-bold mb-1">
                  Care built for your world
                </h4>
                <p className="text-white/85 text-[13px] md:text-[14px]">
                  Explore plans starting at just ₹199/month below.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <a
                  href="#pricing"
                  className="px-6 py-2.5 rounded-xl bg-white text-charcoal font-bold text-[13px] hover:bg-cream shadow-md transition-all active:scale-98 flex items-center gap-1.5"
                >
                  <span>View Plans Below</span>
                  <ArrowRight size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing / Packages Section */}
      <section id="pricing" className="bg-cream border-t border-border px-6 py-16 md:py-24">
        <div className="max-w-[1200px] mx-auto">
          <div className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sage-pale text-[12px] font-bold text-sage uppercase tracking-wider mb-4 border border-sage/20">
              <Sparkles size={14} /> Packages
            </div>
            <h2 className="font-serif text-[clamp(32px,5vw,48px)] text-charcoal mb-4 leading-tight">Simple, Transparent Pricing</h2>
            <p className="text-medium text-[16px] max-w-2xl mx-auto">
              Choose the package that fits your pregnancy journey. No hidden fees or contracts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch max-w-[960px] mx-auto">
            {/* Starter Plan */}
            <div className="bg-white border border-border rounded-[28px] p-8 flex flex-col justify-between hover:shadow-lg transition-all duration-300 relative group">
              <div>
                <span className="text-[12px] font-bold tracking-[1px] uppercase text-medium">Starter</span>
                <h3 className="font-serif text-[28px] font-bold text-charcoal mt-2">Free Plan</h3>

                {/* Free Plan Price Display */}
                <div className="flex flex-col mt-4 mb-6">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-[40px] font-serif font-bold text-charcoal">$0</span>
                    <span className="text-[13px] font-bold text-sage-dark bg-sage-pale/80 px-2.5 py-0.5 rounded-full border border-sage/25 uppercase tracking-wider">Free Forever</span>
                  </div>
                  <div className="text-[12.5px] text-medium italic mt-1.5">Always free for every mother</div>
                </div>

                <p className="text-[14px] text-medium mb-6 leading-relaxed">Essential tracking tools, trimester milestone guides &amp; government welfare schemes, completely free.</p>
                <div className="h-px bg-border mb-6" />
                <ul className="space-y-3.5">
                  {[
                    "Weekly pregnancy tracker & baby development",
                    "Daily kick counter & contraction timer",
                    "Hydration, nutrition, mood & symptom logs",
                    "Hospital bag checklist & birth plan builder",
                    "Trimester scan guides & doctor visit prep",
                    "Central & State Government schemes (PMMVY, JSY)",
                    "Postpartum recovery & fourth trimester support",
                    "Offline-first encrypted local storage"
                  ].map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[13.5px] text-charcoal">
                      <CheckCircle2 size={16} className="text-sage mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={handleStart}
                className="w-full mt-8 py-3.5 rounded-xl border-[1.5px] border-sage text-sage font-bold text-[14px] hover:bg-sage-pale transition-all active:scale-98"
              >
                Start Tracking Free
              </button>
            </div>

            {/* Pro Plan */}
            <div className="bg-white border-2 border-sage rounded-[28px] p-8 flex flex-col justify-between shadow-md hover:shadow-xl transition-all duration-300 relative group scale-102">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-sage text-white text-[11px] font-bold tracking-[1.5px] uppercase py-1 px-4 rounded-full shadow-sm whitespace-nowrap">
                🎉 70% OFF Intro Offer
              </div>
              <div>
                <span className="text-[12px] font-bold tracking-[1px] uppercase text-sage">AI Maternal Companion</span>
                <h3 className="font-serif text-[28px] font-bold text-charcoal mt-2">Pro Plan</h3>

                {/* Pro Plan Price Display — Unified $2.99/mo ($9.99 regular) across Web, iOS & Android */}
                <div className="flex flex-col mt-4 mb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10.5px] font-bold text-amber-900 bg-amber-100 border border-amber-300/60 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      {getPlatform() === 'android'
                        ? '🎉 70% OFF Intro Offer (First 3 Months)'
                        : '🎉 70% OFF Intro Offer (First 12 Months)'}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[40px] font-serif font-bold text-charcoal">$2.99</span>
                    <span className="text-[16px] line-through text-muted font-normal">$9.99</span>
                    <span className="text-[14px] text-medium">/ month</span>
                  </div>
                  <div className="text-[12px] font-bold text-green-600 dark:text-green-400 mt-1">
                    <span>
                      {getPlatform() === 'ios'
                        ? 'Billed securely via Apple App Store • Cancel anytime'
                        : getPlatform() === 'android'
                          ? 'Billed securely via Google Play • Cancel anytime'
                          : 'Billed securely via Apple App Store & Google Play • Cancel anytime'}
                    </span>
                  </div>
                </div>

                <p className="text-[14px] text-medium mb-6 leading-relaxed">Full access to 24/7 AI maternal wellness companions, meal nutrition insights &amp; printable pregnancy summaries.</p>
                <div className="h-px bg-border mb-6" />
                <ul className="space-y-3.5">
                  {[
                    "Everything in Free starter plan",
                    "24/7 Ask OPIN AI Maternal Wellness Companion",
                    "AI Food & Meal Nutrition Guide",
                    "Personal Pregnancy Folder & Printable PDF Summary",
                    "Encrypted Real-Time Cross-Device Partner Sync",
                    "AI Baby Names Generator & Garbh Sanskar Audio",
                    "Priority updates & continuous support"
                  ].map((feat, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[13.5px] text-charcoal">
                      <CheckCircle2 size={16} className="text-sage mt-0.5 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (getPlatform() === 'android' || getPlatform() === 'ios') {
                    setShowLandingPaywall(true);
                  } else {
                    setShowCrossPlatformModal(true);
                  }
                }}
                className="w-full mt-8 py-3.5 rounded-xl bg-sage text-white font-bold text-[14px] hover:bg-sage-dark transition-all shadow-md active:scale-98 cursor-pointer"
              >
                {getPlatform() === 'ios' ? 'View Apple Subscription' : getPlatform() === 'android' ? 'View Google Play Subscription' : 'Upgrade to Pro Plan'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section Divider */}
      <div className="max-w-[1200px] mx-auto px-6 flex items-center justify-center py-6">
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
        <span className="mx-4 px-3.5 py-1 rounded-full bg-sage-pale/80 dark:bg-sage/15 border border-sage/30 dark:border-sage/40 text-sage-dark dark:text-sage font-bold text-[11px] tracking-[2.5px] uppercase shadow-3xs select-none">
          Privacy
        </span>
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      {/* Privacy Section */}
      <section className="max-w-[800px] mx-auto px-6 py-16 md:py-24 text-center">
        <h2 className="font-serif text-4xl text-charcoal mb-4">Core features, always free.</h2>
        <p className="text-medium text-[16px] mb-10">We believe every mother deserves access to tools that make pregnancy safer and less stressful. Tracking, vitals, tasks, and more — free, always.</p>
        <button type="button" onClick={handleStart} className="py-4 px-10 rounded-full bg-sage text-white font-bold text-[16px] hover:bg-sage-dark transition-colors shadow-lg">
          Start Tracking Now
        </button>
      </section>

      {/* Section Divider */}
      <div className="max-w-[1200px] mx-auto px-6 flex items-center justify-center py-6">
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
        <span className="mx-4 px-3.5 py-1 rounded-full bg-sage-pale/80 dark:bg-sage/15 border border-sage/30 dark:border-sage/40 text-sage-dark dark:text-sage font-bold text-[11px] tracking-[2.5px] uppercase shadow-3xs select-none">
          Reviews
        </span>
        <div className="h-[1px] flex-grow bg-gradient-to-r from-transparent via-border to-transparent" />
      </div>

      {/* Testimonials */}
      <section className="bg-white px-6 py-16 md:py-24">
        <div className="max-w-[1200px] mx-auto">
          <div className="text-center mb-16">
            <h2 className="font-serif text-3xl text-charcoal mb-2">Trusted by expectant mothers</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {[
              { review: "I love how personal it feels — everything is tailored to my pregnancy week and my situation.", author: "Priya M.", loc: "Mumbai" },
              { review: "The kick counter works perfectly. Simple, fast, exactly what I needed when my doctor asked me to track.", author: "Kavitha R.", loc: "Bangalore" },
              { review: "The core features are free and work even when I'm travelling. Such a blessing!", author: "Anjali S.", loc: "Delhi" },
              { review: "The AI food scanner saved me so much anxiety during my babymoon in Goa. Highly recommend!", author: "Sneha P.", loc: "Goa" },
              { review: "Finally an app that understands local contexts and government schemes.", author: "Divya K.", loc: "Chennai" },
              { review: "The vaccination reminders and daily tips kept me so reassured. A must-have for every expectant mom!", author: "Meera J.", loc: "Pune" }
            ].map((t, i) => (
              <div key={i} className="bg-cream p-8 rounded-[20px] relative shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between h-full">
                <div>
                  <div className="absolute top-6 right-6 text-sage/20 font-serif text-6xl leading-none">"</div>
                  <p className="text-[15px] text-charcoal leading-relaxed mb-6 italic relative z-10">"{t.review}"</p>
                </div>
                <div className="flex items-center gap-3 mt-auto">
                  <div className="w-10 h-10 rounded-full bg-sage-light text-white flex items-center justify-center font-bold text-[14px]">
                    {t.author.charAt(0)}
                  </div>
                  <div>
                    <div className="font-bold text-[14px] text-charcoal">{t.author}</div>
                    <div className="text-[12px] text-medium">{t.loc}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-charcoal text-white px-6 py-12 text-center md:text-left">
        <div className="max-w-[1200px] mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-center border-b border-light/20 pb-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-4 justify-center md:justify-start">
              <img src="/logo.png" alt="Our Pregnancy Logo" className="w-8 h-8 object-contain" />
              <span className="font-serif text-[24px] font-semibold text-sage tracking-wide notranslate">Our Pregnancy</span>
            </div>
            <p className="text-[14px] text-light">Made with ❤️ for expectant mothers</p>
          </div>

          <div className="flex flex-col md:flex-row md:justify-end gap-4 md:gap-8 text-[14px] text-light">
            <a href="/team" onClick={(e) => { e.preventDefault(); navigate('/team'); }} className="hover:text-white transition-colors">Meet the Team</a>
            <a href="/blogs" onClick={(e) => { e.preventDefault(); navigate('/blogs'); }} className="hover:text-white transition-colors">Blogs</a>
            <a href="/careers" onClick={(e) => { e.preventDefault(); navigate('/careers'); }} className="hover:text-white transition-colors">Careers</a>
            <a href="/privacy" onClick={(e) => { e.preventDefault(); navigate('/privacy'); }} className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="/terms" onClick={(e) => { e.preventDefault(); navigate('/terms'); }} className="hover:text-white transition-colors">Terms of Service</a>
            <a href="mailto:support@ourpregnancy.in" onClick={(e) => handleEmailClick("support@ourpregnancy.in", e)} className="hover:text-white transition-colors">support@ourpregnancy.in</a>
          </div>
        </div>

        <div className="flex justify-center items-center gap-2 text-[13px] text-light/70">
          <Lock className="w-4 h-4" />
          Your data is encrypted and only accessible by you.
        </div>
      </footer>

      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-[100] bg-charcoal text-white px-5 py-3 rounded-[12px] shadow-lg flex items-center gap-2 text-sm font-semibold animate-in slide-in-from-bottom-5 duration-300 border border-light/20">
          <span>📋</span> {toastMessage}
        </div>
      )}

      <ApplePaywallModal
        isOpen={showLandingPaywall}
        onClose={() => setShowLandingPaywall(false)}
        featureTitle="Our Pregnancy Pro"
      />

      {!__NATIVE_MOBILE__ && (
        <React.Suspense fallback={null}>
          <CrossPlatformUpgradeModal
            isOpen={showCrossPlatformModal}
            onClose={() => setShowCrossPlatformModal(false)}
          />
        </React.Suspense>
      )}

    </div>
  );
};
