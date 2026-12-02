import React, { useState, useEffect } from 'react';
import { usePlanner } from '../store';
import { fmtShort } from '../utils';
import { navigate } from '../utils/navigation';
import { auth } from '../firebase';
import { Moon, Sun, ChevronDown } from 'lucide-react';

interface HeaderProps {
  isMobileMenuOpen?: boolean;
  setIsMobileMenuOpen?: (open: boolean) => void;
  progressPct?: number;
  hideMenuIcon?: boolean;
  toggleDarkMode?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  isMobileMenuOpen = false, 
  setIsMobileMenuOpen, 
  progressPct,
  hideMenuIcon = false 
}) => {
  const { state, updateState, toggleDarkMode } = usePlanner();
  const [currentUser, setCurrentUser] = useState(auth.currentUser);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((u) => setCurrentUser(u));
    return () => unsubscribe();
  }, []);

  return (
    <header className="bg-white dark:bg-[#1B2936] border-b border-border/70 dark:border-border/20 sticky top-0 z-50 shadow-2xs no-print w-full transition-colors">
      <div className="w-full max-w-[1240px] mx-auto flex items-center justify-between min-h-[66px] px-4 md:px-8 lg:px-10">

        <div className="flex items-center shrink-0">
          {!hideMenuIcon && setIsMobileMenuOpen && (
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden mr-3 p-1.5 text-sage hover:bg-sage-pale/60 rounded-lg transition-colors cursor-pointer"
              aria-label="Open Navigation Menu"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
          )}
          <button
            onClick={() => updateState({ isSetup: false })}
            className="flex items-center gap-2.5 md:pr-6 md:border-r border-border/60 md:mr-4 cursor-pointer bg-transparent border-none hover:opacity-85 transition-opacity text-sage logo-interact"
          >
            <img src="/logo.png" alt="Our Pregnancy Logo" className="w-7 h-7 md:w-8 md:h-8 object-contain shrink-0" />
            <span className="font-serif text-[20px] md:text-[23px] font-semibold tracking-tight text-charcoal dark:text-cream whitespace-nowrap notranslate">Our Pregnancy</span>
          </button>
        </div>

        {/* Gestational Timeline Telemetry (Desktop) */}
        <div className="hidden md:flex items-center justify-center gap-1.5 flex-1 px-4 min-w-max">
          <div className="flex items-center bg-charcoal/5 dark:bg-white/5 border border-border/60 dark:border-border/15 rounded-xl px-3 py-1.5 divide-x divide-border/60 dark:divide-border/15 shadow-3xs">
            <div className="px-3 text-center">
              <div className="text-[9px] font-bold tracking-wider uppercase text-charcoal/50 dark:text-stone-300">LMP (est.)</div>
              <div className="font-serif text-[14px] font-semibold text-charcoal dark:text-cream">{fmtShort(state.lmp)}</div>
            </div>
            <div className="px-3 text-center">
              <div className="text-[9px] font-bold tracking-wider uppercase text-charcoal/50 dark:text-stone-300">T1 ends</div>
              <div className="font-serif text-[14px] font-semibold text-charcoal dark:text-cream">{fmtShort(state.t1End)}</div>
            </div>
            <div className="px-3 text-center">
              <div className="text-[9px] font-bold tracking-wider uppercase text-charcoal/50 dark:text-stone-300">T2 ends</div>
              <div className="font-serif text-[14px] font-semibold text-charcoal dark:text-cream">{fmtShort(state.t2End)}</div>
            </div>
            <div className="px-3 text-center">
              <div className="text-[9px] font-bold tracking-wider uppercase text-sage-dark dark:text-sage">Due date</div>
              <div className="font-serif text-[14px] font-bold text-sage-dark dark:text-sage">{fmtShort(state.dueDate)}</div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Company Dropdown */}
          <div className="relative group hidden md:block">
            <button className="text-[13.5px] font-semibold text-charcoal/80 dark:text-cream/80 hover:text-sage-dark dark:hover:text-sage transition-colors flex items-center gap-1.5 cursor-pointer py-2 px-2 rounded-lg hover:bg-sage-pale/20">
              <span>Company</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-60 transition-transform group-hover:rotate-180" />
            </button>
            <div className="absolute top-[100%] right-0 mt-1 w-44 bg-white dark:bg-[#1B2936] border border-border/80 dark:border-border/20 rounded-xl shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 flex flex-col py-1.5 z-50">
              <a href="/team" onClick={(e) => { e.preventDefault(); navigate('/team'); }} className="px-4 py-2 text-[13px] font-medium text-charcoal/80 dark:text-cream/80 hover:text-sage-dark dark:hover:text-sage hover:bg-sage-pale/30 transition-colors text-left">Our Team</a>
              <a href="/blogs" onClick={(e) => { e.preventDefault(); navigate('/blogs'); }} className="px-4 py-2 text-[13px] font-medium text-charcoal/80 dark:text-cream/80 hover:text-sage-dark dark:hover:text-sage hover:bg-sage-pale/30 transition-colors text-left">Blogs</a>
              <a href="/careers" onClick={(e) => { e.preventDefault(); navigate('/careers'); }} className="px-4 py-2 text-[13px] font-medium text-charcoal/80 dark:text-cream/80 hover:text-sage-dark dark:hover:text-sage hover:bg-sage-pale/30 transition-colors text-left">Careers</a>
            </div>
          </div>

          {!currentUser ? (
            <button
              onClick={() => navigate('/dashboard/profile')}
              className="px-3 py-1.5 text-[11.5px] font-bold bg-sage text-white rounded-full hover:bg-sage-dark transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer shrink-0"
              title="Sign in with Google to sync your journey"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-3.5 h-3.5 bg-white rounded-full p-0.5 shrink-0" />
              <span>Sign In</span>
            </button>
          ) : (
            <button
              onClick={() => navigate('/dashboard/profile')}
              className="w-8 h-8 rounded-full bg-sage text-white font-bold text-[12px] flex items-center justify-center hover:opacity-90 transition-opacity shadow-2xs shrink-0 cursor-pointer"
              title={`Logged in as ${currentUser.email}`}
            >
              {(currentUser.displayName || currentUser.email || 'U').charAt(0).toUpperCase()}
            </button>
          )}
          
          {/* Mobile Dark Mode Toggle */}
          <button
            onClick={toggleDarkMode}
            className="md:hidden p-2 rounded-xl border border-border/80 dark:border-border/20 transition-all text-charcoal dark:text-cream cursor-pointer flex items-center justify-center w-8 h-8 hover:bg-sage-pale/30"
            title="Toggle Dark Mode"
          >
            {state.isDarkModeActive ? <Moon className="w-4 h-4 text-sage" /> : <Sun className="w-4 h-4 text-amber-500" />}
          </button>

          <div className="hidden md:flex items-center gap-3 pl-3 border-l border-border/60">
            {progressPct !== undefined && (
              <div className="flex items-center gap-2">
                <div className="w-[80px] h-[5px] bg-border/80 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-sage rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="text-[11.5px] font-semibold text-sage-dark dark:text-sage whitespace-nowrap">{progressPct}%</div>
              </div>
            )}
            <button
              onClick={toggleDarkMode}
              className={`p-2 border border-border/70 dark:border-border/20 rounded-xl transition-all cursor-pointer flex items-center justify-center
                ${state.isDarkModeActive ? 'text-sage-dark dark:text-sage bg-sage-pale/40 dark:bg-sage/10' : 'text-charcoal/70 dark:text-slate-300 hover:text-charcoal hover:bg-cream'}`}
              title="Toggle Dark Mode"
              aria-label="Toggle Dark Mode"
            >
              {state.isDarkModeActive ? <Moon className="w-4 h-4 text-sage" /> : <Sun className="w-4 h-4 text-amber-500" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
