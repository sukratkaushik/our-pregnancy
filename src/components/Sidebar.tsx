import React, { useState, useEffect } from 'react';
import { usePlanner } from '../store';
import { DEV_TASKS, MED_TASKS, PREP_TASKS, FIN_TASKS, DEADLINE_TASKS, VACC_TASKS } from '../data';
import { Task } from '../types';
import { auth, signInWithGoogle, signInWithApple } from '../firebase';
import { signOut } from 'firebase/auth';
import { saveJourney } from '../cloudSync';
import {
  ChevronDown,
  ChevronRight,
  Star,
  Search,
  X,
  Flower2,
  Footprints,
  Timer,
  Activity,
  Smile,
  Droplets,
  Utensils,
  TrendingUp,
  HeartHandshake,
  BookOpen,
  Sparkles,
  ScanLine,
  Baby,
  Plane,
  Wind,
  Sprout,
  CalendarCheck,
  Luggage,
  Landmark,
  ClipboardCheck,
  Coins,
  Calendar,
  Stethoscope,
  FolderArchive,
  ScrollText,
  Heart,
  Settings,
  MessageSquareHeart,
  ShieldCheck,
  Crown,
  FileDown,
  LogOut,
  ArrowRight,
  Sun,
  Moon,
} from 'lucide-react';
import { navigate } from '../utils/navigation';
import { getPlatform, isApplePlatform } from '../utils/nativeBridge';
import { AppleIcon } from './common/AppleIcon';
import { isSuperAdminEmail } from '../utils/adminConfig';
import { ApplePaywallModal } from './ApplePaywallModal';
import { CrossPlatformUpgradeModal } from './CrossPlatformUpgradeModal';

type SidebarProps = {
  activePage: string;
  setActivePage: (page: string) => void;
  filterTasks: (tasks: Task[]) => Task[];
  isMobile?: boolean;
};

const CATEGORIES: Record<string, { label: string, items: string[] }> = {
  daily: {
    label: "Daily Logs",
    items: ['kickcounter', 'contractions', 'vitals', 'mood', 'hydration', 'nutrition', 'symptoms', 'partnersync', 'notes']
  },
  smart: {
    label: "Smart Tools",
    items: ['askourpregnancy', 'foodscanner', 'babynames', 'travel', 'breathing']
  },
  tasks: {
    label: "Planning & Tasks",
    items: ['dev', 'baby-prep-bag', 'birthplan']
  },
  health: {
    label: "Medical & Govt",
    items: ['medical-schedule', 'cost-schemes', 'medical-reports']
  },
  labor: {
    label: "Labor & Postpartum",
    items: ['postpartum']
  }
};

export const Sidebar: React.FC<SidebarProps> = ({ activePage, setActivePage, filterTasks, isMobile = false }) => {
  const { state, toggleDarkMode, resetPlan, toggleFavoritePage, restoreJourney } = usePlanner();
  const planTier = state.planTier || (state.isPremium ? 'premium' : 'free');

  const [searchQuery, setSearchQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | 'free' | 'pro'>('all');
  const [showMobilePaywall, setShowMobilePaywall] = useState(false);
  const [showCrossPlatformModal, setShowCrossPlatformModal] = useState(false);

  // Accordion state (for desktop accordion view)
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    daily: true,
    smart: true,
    tasks: false,
    health: false,
    labor: false,
  });

  // Drill-down state (for mobile category view)
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  // Auto-set category based on activePage (for mobile drawer AND desktop accordion auto-expand)
  useEffect(() => {
    const foundCategory = Object.keys(CATEGORIES).find(catId =>
      CATEGORIES[catId].items.includes(activePage)
    );
    if (foundCategory) {
      if (isMobile) {
        setActiveCategory(foundCategory);
      } else {
        setExpandedSections(prev => ({ ...prev, [foundCategory]: true }));
      }
    } else if (activePage === 'tracker' && isMobile) {
      setActiveCategory(null);
    }
  }, [activePage, isMobile]);

  const getProgress = (tasks: Task[]) => {
    const filtered = filterTasks(tasks);
    const total = filtered.length;
    const done = filtered.filter(t => state.checked[t.id]).length;
    return { done, total };
  };

  const devTasks = [...DEV_TASKS.t1, ...DEV_TASKS.t2, ...DEV_TASKS.t3];
  const medTasks = [...MED_TASKS.t1, ...MED_TASKS.t2, ...MED_TASKS.t3, ...VACC_TASKS];
  const prepTasks = [...PREP_TASKS.t1, ...PREP_TASKS.t2, ...PREP_TASKS.t3];

  const handleLogout = async () => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      resetPlan();
      navigate('/');
    } catch (error) {
      console.error("Logout failed", error);
    }
  };

  const ALL_NAV_ITEMS: Array<{
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    tier: 'free' | 'pro';
    progress?: { done: number; total: number };
    hideFavorite?: boolean;
  }> = [
    { id: 'tracker', icon: Flower2, label: 'My Journey', tier: 'free', hideFavorite: true },
    { id: 'kickcounter', icon: Footprints, label: 'Kick Counter', tier: 'free' },
    { id: 'contractions', icon: Timer, label: 'Contraction Timer', tier: 'free' },
    { id: 'vitals', icon: Activity, label: 'Health Metrics', tier: 'free' },
    { id: 'mood', icon: Smile, label: 'Mood Tracker', tier: 'free' },
    { id: 'hydration', icon: Droplets, label: 'Hydration', tier: 'free' },
    { id: 'nutrition', icon: Utensils, label: 'Nutrition', tier: 'free' },
    { id: 'symptoms', icon: TrendingUp, label: 'Symptom Log', tier: 'free' },
    { id: 'partnersync', icon: HeartHandshake, label: 'Partner Sync', tier: 'pro' },
    { id: 'notes', icon: BookOpen, label: 'Notes & Journal', tier: 'free' },
    { id: 'askourpregnancy', icon: Sparkles, label: 'OPIN AI', tier: 'pro' },
    { id: 'foodscanner', icon: ScanLine, label: 'AI Food Guide', tier: 'pro' },
    { id: 'babynames', icon: Baby, label: 'Name Generator', tier: 'pro' },
    { id: 'travel', icon: Plane, label: 'Safe Travel Guide', tier: 'pro' },
    { id: 'breathing', icon: Wind, label: 'Garbh Sanskar', tier: 'pro' },
    { id: 'dev', icon: Sprout, label: 'Development', tier: 'free', progress: getProgress(devTasks) },
    { id: 'medical-schedule', icon: CalendarCheck, label: 'Visits & Vaccines', tier: 'free', progress: getProgress(DEADLINE_TASKS) },
    { id: 'baby-prep-bag', icon: Luggage, label: 'Hospital Bag', tier: 'free', progress: getProgress(prepTasks) },
    { id: 'cost-schemes', icon: Landmark, label: 'Govt. Benefits', tier: 'free', progress: getProgress(FIN_TASKS) },
    { id: 'prep', icon: ClipboardCheck, label: 'Preparation', tier: 'free', progress: getProgress(prepTasks) },
    { id: 'finance', icon: Coins, label: 'Financial', tier: 'free', progress: getProgress(FIN_TASKS) },
    { id: 'deadlines', icon: Calendar, label: 'Deadlines', tier: 'free', progress: getProgress(DEADLINE_TASKS) },
    { id: 'medical', icon: Stethoscope, label: 'Medical', tier: 'free', progress: getProgress(medTasks) },
    { id: 'medical-reports', icon: FolderArchive, label: 'Medical Reports', tier: 'pro' },
    { id: 'schemes', icon: Landmark, label: 'Govt. Benefits', tier: 'free' },
    { id: 'hospitalbag', icon: Luggage, label: 'Hospital Bag', tier: 'free' },
    { id: 'birthplan', icon: ScrollText, label: 'Birth Plan Builder', tier: 'free' },
    { id: 'postpartum', icon: Heart, label: 'Early Parenthood', tier: 'free' },
    { id: 'profile', icon: Settings, label: 'Settings & Profile', tier: 'free', hideFavorite: true },
    { id: 'feedback', icon: MessageSquareHeart, label: 'Feedback & Support', tier: 'free', hideFavorite: true },
    ...(state.isAdmin || isSuperAdminEmail(auth.currentUser?.email) ? [{ id: 'admin-panel', icon: ShieldCheck, label: 'Admin Suite', tier: 'pro' as const, hideFavorite: true }] : []),
  ];

  const NavItem = ({
    id,
    icon: Icon,
    label,
    tier,
    progress,
    hideFavorite
  }: {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    tier?: 'free' | 'pro';
    progress?: { done: number; total: number };
    hideFavorite?: boolean;
  }) => {
    const isActive = activePage === id;
    const isFav = state.favoritePages?.includes(id);
    const effectiveTier = tier || ALL_NAV_ITEMS.find(i => i.id === id)?.tier || 'free';

    return (
      <div className="group relative flex items-center mb-0.5">
        <button
          onClick={() => {
            setActivePage(id);
            setSearchQuery('');
          }}
          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium cursor-pointer transition-all duration-150 w-full text-left
            ${isActive
              ? 'bg-sage-pale/70 dark:bg-sage/15 text-sage-dark dark:text-sage font-semibold shadow-xs'
              : 'bg-transparent text-charcoal/75 dark:text-cream/80 hover:bg-sage-pale/35 hover:text-charcoal dark:hover:text-cream dark:hover:bg-sage-pale/5'}
            ${!hideFavorite ? (isFav ? 'pr-7' : 'group-hover:pr-7') : ''}`}
        >
          <span className={`w-4 h-4 shrink-0 transition-colors flex items-center justify-center ${isActive ? 'text-sage-dark dark:text-sage' : 'text-charcoal/50 dark:text-stone-300 group-hover:text-sage-dark dark:group-hover:text-sage'}`}>
            <Icon className="w-4 h-4" />
          </span>
          <span className="flex-1 min-w-0 truncate leading-snug" title={label}>{label}</span>

          {/* Progress (for checklist tasks) */}
          {progress && progress.total > 0 ? (
            <div className="ml-auto min-w-[38px] flex flex-col gap-1 items-end shrink-0">
              <span className={`text-[10.5px] font-medium tabular-nums leading-none ${isActive ? 'text-sage-dark dark:text-sage font-semibold' : 'text-charcoal/60 dark:text-stone-300'}`}>
                {progress.done}/{progress.total}
              </span>
              <div className="w-10 h-1 bg-charcoal/10 dark:bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full ${isActive ? 'bg-sage-dark dark:bg-sage' : 'bg-sage/60 dark:bg-sage/60'} transition-all duration-300`}
                  style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                />
              </div>
            </div>
          ) : effectiveTier === 'pro' ? (
            /* Tier Badge - ONLY show for Pro items! Free is the baseline expectation */
            <span className="ml-auto shrink-0 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full leading-none bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
              PRO
            </span>
          ) : null}
        </button>
        {!hideFavorite && (
          <button
            onClick={(e) => { e.stopPropagation(); toggleFavoritePage(id); }}
            className={`absolute right-1.5 p-1 rounded-md transition-opacity
              ${isFav ? 'opacity-100 text-gold' : 'opacity-0 group-hover:opacity-100 text-charcoal/60 hover:text-gold hover:bg-gold/10'}`}
            title={isFav ? "Remove from Favorites" : "Add to Favorites"}
          >
            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-gold' : ''}`} />
          </button>
        )}
      </div>
    );
  };

  const isSearching = searchQuery.trim().length > 0;
  const filteredNavItems = ALL_NAV_ITEMS.filter(item => {
    const matchesSearch = !isSearching || item.label.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTier = tierFilter === 'all' || item.tier === tierFilter;
    return matchesSearch && matchesTier;
  });

  const getCategoryVisibleItems = (catId: string) => {
    return CATEGORIES[catId].items
      .map(itemId => ALL_NAV_ITEMS.find(i => i.id === itemId))
      .filter((item): item is NonNullable<typeof item> => {
        if (!item) return false;
        if (tierFilter !== 'all' && item.tier !== tierFilter) return false;
        return true;
      });
  };

  const renderTierFilter = () => (
    <div className="flex items-center p-1 bg-charcoal/5 dark:bg-white/5 rounded-xl mb-3 mx-2 border border-border/50">
      {(['all', 'free', 'pro'] as const).map(tier => {
        const isSelected = tierFilter === tier;
        return (
          <button
            key={tier}
            type="button"
            onClick={() => setTierFilter(tier)}
            className={`flex-1 py-1 px-2 text-[11.5px] font-medium rounded-lg transition-all capitalize cursor-pointer text-center leading-none
              ${isSelected
                ? 'bg-white dark:bg-charcoal text-charcoal dark:text-cream shadow-xs font-semibold'
                : 'text-charcoal/60 dark:text-stone-300 hover:text-charcoal'}`}
          >
            {tier === 'all' ? 'All' : tier === 'free' ? 'Free' : 'Pro'}
          </button>
        );
      })}
    </div>
  );

  const renderSearchInput = () => (
    <div className="relative mb-2 px-2">
      <div className="relative flex items-center group">
        <Search className="absolute left-3 w-4 h-4 text-charcoal/45 pointer-events-none transition-colors group-focus-within:text-sage-dark dark:group-focus-within:text-sage" />
        <input
          type="text"
          placeholder="Search features..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-9 pr-8 py-2 text-[13px] font-sans font-medium rounded-xl border border-border/70 dark:border-border/20 bg-white dark:bg-charcoal/15 text-charcoal dark:text-cream placeholder:text-charcoal/40 focus:outline-none focus:border-sage-dark dark:focus:border-sage focus:ring-2 focus:ring-sage/15 transition-all shadow-xs"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-2.5 p-1 rounded-md text-charcoal/50 hover:text-charcoal dark:hover:text-cream transition-all"
            title="Clear Search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );

  const renderSearchResults = () => (
    <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-200">
      <div className="text-[12px] font-semibold tracking-wider uppercase text-sage-dark dark:text-sage mb-2 pl-3 flex items-center justify-between">
        <span>Search Results ({filteredNavItems.length})</span>
        <button onClick={() => setSearchQuery('')} className="text-charcoal/55 hover:text-sage-dark dark:hover:text-sage normal-case font-normal text-[11px] cursor-pointer">
          Clear
        </button>
      </div>
      {filteredNavItems.length > 0 ? (
        filteredNavItems.map(item => (
          <NavItem
            key={item.id}
            id={item.id}
            icon={item.icon}
            label={item.label}
            progress={item.progress}
            hideFavorite={item.hideFavorite}
          />
        ))
      ) : (
        <div className="text-[13px] text-charcoal/60 py-4 px-3 text-center italic">
          No features found matching "{searchQuery}"
        </div>
      )}
    </div>
  );

  const CategoryButton = ({ id, label }: { id: string, label: string }) => {
    return (
      <button
        onClick={() => setActiveCategory(id)}
        className="w-full flex items-center justify-between py-3 border-b border-border/50 dark:border-border/10 text-charcoal/85 hover:text-sage-dark dark:hover:text-sage transition-all cursor-pointer text-left group"
      >
        <span className="text-[13px] font-semibold tracking-wide uppercase group-hover:translate-x-0.5 transition-transform duration-200 leading-normal whitespace-normal text-left flex-1">{label}</span>
        <ChevronRight className="w-4 h-4 text-charcoal/45 group-hover:text-sage-dark dark:group-hover:text-sage group-hover:translate-x-0.5 transition-all duration-200" />
      </button>
    );
  };

  // Mobile Drill-Down Layout (active sub-group view)
  if (isMobile && activeCategory && !isSearching) {
    const categoryInfo = CATEGORIES[activeCategory];
    return (
      <div className="sticky top-[80px] pt-4 md:pt-8 no-print">
        {renderSearchInput()}
        {renderTierFilter()}
        <button
          onClick={() => setActiveCategory(null)}
          className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide uppercase text-sage-dark dark:text-sage hover:text-sage dark:hover:text-sage-light mb-4 cursor-pointer px-3"
        >
          ← Back to Categories
        </button>
        <div className="text-[12px] font-semibold tracking-wider uppercase text-charcoal/60 mb-3 pl-3">
          {categoryInfo.label}
        </div>
        <div className="space-y-0.5 animate-in fade-in slide-in-from-left-2 duration-300">
          {categoryInfo.items.map(itemId => {
            const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
            if (!item) return null;
            if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
            return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
          })}
        </div>
      </div>
    );
  }

  // Mobile Drill-Down Layout (main category list view)
  if (isMobile) {
    return (
      <div className="sticky top-[80px] pt-4 md:pt-8 no-print">
        {renderSearchInput()}
        {renderTierFilter()}

        {isSearching ? (
          renderSearchResults()
        ) : (
          <>
            {(tierFilter === 'all' || tierFilter === 'free') && (
              <NavItem id="tracker" icon={Flower2} label="My Journey" hideFavorite />
            )}

            {state.favoritePages && state.favoritePages.length > 0 && (
              <div className="mt-4 mb-2">
                <div className="text-[12px] font-semibold tracking-wider uppercase text-gold mb-2 pl-3 flex items-center gap-1.5">
                  <Star className="w-3 h-3 fill-gold" /> Favourites
                </div>
                <div className="space-y-0.5">
                  {state.favoritePages
                    .filter(pageId => {
                      if (tierFilter === 'all') return true;
                      const item = ALL_NAV_ITEMS.find(i => i.id === pageId);
                      return item?.tier === tierFilter;
                    })
                    .map(pageId => {
                      const item = ALL_NAV_ITEMS.find(i => i.id === pageId);
                      if (!item) return null;
                      return <NavItem key={`fav-${item.id}`} id={item.id} icon={item.icon} label={item.label} progress={item.progress} hideFavorite />;
                    })}
                </div>
              </div>
            )}

            <div className="mt-4 mb-2">
              <div className="text-[12px] font-semibold tracking-wider uppercase text-charcoal/60 mb-1.5 pl-3 leading-normal whitespace-normal">Features</div>
              <div className="flex flex-col">
                {Object.keys(CATEGORIES).map(catId => {
                  if (getCategoryVisibleItems(catId).length === 0) return null;
                  return <CategoryButton key={catId} id={catId} label={CATEGORIES[catId].label} />;
                })}
              </div>
            </div>

            <div className="h-px bg-border/50 dark:bg-border/10 my-4" />
            {(tierFilter === 'all' || tierFilter === 'pro') && (
              <NavItem id="partnersync" icon={HeartHandshake} label="Partner Sync" />
            )}
            {(tierFilter === 'all' || tierFilter === 'free') && (
              <NavItem id="notes" icon={BookOpen} label="Notes & Journal" />
            )}
          </>
        )}

        <div className="h-px bg-border/50 dark:bg-border/10 my-4" />

        <div className="space-y-2">
          <button
            onClick={toggleDarkMode}
            className={`w-full py-2.5 px-3.5 border border-border/80 dark:border-border/20 rounded-xl font-sans text-[13px] font-medium cursor-pointer transition-all flex items-center justify-between shadow-xs
              ${state.isDarkModeActive ? 'bg-sage-pale/60 border-sage/40 text-sage-dark dark:text-sage font-semibold' : 'bg-white dark:bg-charcoal/15 text-charcoal/85 hover:border-charcoal'}`}
          >
            <span className="flex items-center gap-2">
              {state.isDarkModeActive ? <Moon className="w-4 h-4 text-sage-dark dark:text-sage" /> : <Sun className="w-4 h-4 text-amber-500" />}
              <span>Dark Mode</span>
            </span>
            <div className={`w-8 h-4 rounded-full relative transition-colors ${state.isDarkModeActive ? 'bg-sage' : 'bg-border'}`}>
              <div className={`absolute top-[2px] w-3 h-3 rounded-full bg-white transition-all shadow-sm ${state.isDarkModeActive ? 'left-[18px]' : 'left-[2px]'}`} />
            </div>
          </button>

          {planTier === 'premium' || state.isPremium || state.isAdmin ? (
            <div className="w-full py-2.5 px-3.5 bg-yellow-500/10 dark:bg-yellow-500/20 border border-gold/20 rounded-xl font-sans text-[12.5px] font-semibold text-yellow-700 dark:text-gold flex items-center gap-2 shadow-xs">
              <Crown className="w-4 h-4 text-amber-500" />
              <span>Pro Plan Active</span>
            </div>
          ) : (
            <button
              onClick={() => {
                if (getPlatform() === 'android' || getPlatform() === 'ios') {
                  setShowMobilePaywall(true);
                } else {
                  setShowCrossPlatformModal(true);
                }
              }}
              className="w-full py-2.5 px-3.5 bg-yellow-500/10 dark:bg-yellow-500/20 border border-gold/40 rounded-xl font-sans text-[13px] font-semibold text-yellow-800 dark:text-gold cursor-pointer transition-all hover:bg-gold hover:text-charcoal flex items-center justify-between shadow-xs"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Upgrade to Pro Plan</span>
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => {
              import('../utils/pdfExport').then(module => {
                module.exportToPDF(state);
              });
            }}
            className="w-full py-2.5 px-3.5 bg-white dark:bg-charcoal/15 border border-border/80 dark:border-border/20 rounded-xl font-sans text-[13px] font-medium text-charcoal/85 hover:text-sage-dark hover:bg-sage-pale/40 hover:border-sage/30 transition-all flex items-center gap-2.5 cursor-pointer text-left shadow-xs"
          >
            <FileDown className="w-4 h-4 text-charcoal/60" />
            <span>Export Care Plan PDF</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full py-2.5 px-3.5 bg-white dark:bg-charcoal/15 border border-border/80 dark:border-border/20 rounded-xl font-sans text-[13px] font-medium text-critical/85 hover:text-critical hover:bg-critical-bg hover:border-critical/30 transition-all flex items-center gap-2.5 cursor-pointer text-left shadow-xs"
          >
            <LogOut className="w-4 h-4 text-critical/80" />
            <span>Log Out</span>
          </button>
        </div>
        <ApplePaywallModal
          isOpen={showMobilePaywall}
          onClose={() => setShowMobilePaywall(false)}
          featureTitle="Our Pregnancy Pro"
        />
      </div>
    );
  }

  // Desktop Accordion Layout
  const SectionHeader = ({ id, label }: { id: string, label: string }) => {
    const isExpanded = expandedSections[id];
    const visibleCount = getCategoryVisibleItems(id).length;
    if (visibleCount === 0) return null;

    return (
      <div
        className="flex items-center justify-between cursor-pointer py-1.5 mt-3 mb-1 pl-3 select-none group rounded-lg hover:bg-sage-pale/20 transition-colors"
        onClick={() => setExpandedSections(prev => ({ ...prev, [id]: !prev[id] }))}
      >
        <div className="text-[11.5px] font-semibold tracking-wider uppercase text-charcoal/50 dark:text-stone-300 group-hover:text-sage-dark dark:group-hover:text-sage transition-colors leading-normal whitespace-normal text-left flex-1">
          {label}
        </div>
        <div className="text-charcoal/45 group-hover:text-sage-dark dark:group-hover:text-sage flex items-center justify-center w-5 h-5 rounded transition-colors mr-1">
          {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </div>
      </div>
    );
  };

  return (
    <div className="pt-4 no-print">
      {renderSearchInput()}
      {renderTierFilter()}

      {isSearching ? (
        renderSearchResults()
      ) : (
        <>
          {(tierFilter === 'all' || tierFilter === 'free') && (
            <NavItem id="tracker" icon={Flower2} label="My Journey" hideFavorite />
          )}

          {state.favoritePages && state.favoritePages.length > 0 && (
            <div className="mt-3 mb-1">
              <div className="text-[11.5px] font-semibold tracking-wider uppercase text-gold mb-1.5 pl-3 flex items-center gap-1.5">
                <Star className="w-3 h-3 fill-gold" /> Favourites
              </div>
              <div className="space-y-0.5">
                {state.favoritePages
                  .filter(pageId => {
                    if (tierFilter === 'all') return true;
                    const item = ALL_NAV_ITEMS.find(i => i.id === pageId);
                    return item?.tier === tierFilter;
                  })
                  .map(pageId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === pageId);
                    if (!item) return null;
                    return <NavItem key={`fav-${item.id}`} id={item.id} icon={item.icon} label={item.label} progress={item.progress} hideFavorite />;
                  })}
              </div>
            </div>
          )}

          {getCategoryVisibleItems('daily').length > 0 && (
            <>
              <SectionHeader id="daily" label="Daily Logs" />
              {expandedSections['daily'] && (
                <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {CATEGORIES.daily.items.map(itemId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
                    if (!item) return null;
                    if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
                    return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
                  })}
                </div>
              )}
            </>
          )}

          {getCategoryVisibleItems('smart').length > 0 && (
            <>
              <SectionHeader id="smart" label="Smart Tools" />
              {expandedSections['smart'] && (
                <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {CATEGORIES.smart.items.map(itemId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
                    if (!item) return null;
                    if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
                    return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
                  })}
                </div>
              )}
            </>
          )}

          {getCategoryVisibleItems('tasks').length > 0 && (
            <>
              <SectionHeader id="tasks" label="Planning & Tasks" />
              {expandedSections['tasks'] && (
                <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {CATEGORIES.tasks.items.map(itemId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
                    if (!item) return null;
                    if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
                    return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
                  })}
                </div>
              )}
            </>
          )}

          {getCategoryVisibleItems('health').length > 0 && (
            <>
              <SectionHeader id="health" label="Medical & Govt" />
              {expandedSections['health'] && (
                <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {CATEGORIES.health.items.map(itemId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
                    if (!item) return null;
                    if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
                    return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
                  })}
                </div>
              )}
            </>
          )}

          {getCategoryVisibleItems('labor').length > 0 && (
            <>
              <SectionHeader id="labor" label="Labor & Postpartum" />
              {expandedSections['labor'] && (
                <div className="space-y-0.5 animate-in fade-in slide-in-from-top-1 duration-150">
                  {CATEGORIES.labor.items.map(itemId => {
                    const item = ALL_NAV_ITEMS.find(i => i.id === itemId);
                    if (!item) return null;
                    if (tierFilter !== 'all' && item.tier !== tierFilter) return null;
                    return <NavItem key={item.id} id={item.id} icon={item.icon} label={item.label} progress={item.progress} />;
                  })}
                </div>
              )}
            </>
          )}

        </>
      )}

      {/* Utilities Group (Export PDF & Logout) */}
      <div className="h-px bg-border/60 my-4 mx-2" />
      <div className="space-y-1.5 px-1">
        {planTier === 'free' && getPlatform() !== 'ios' && (
          <button
            onClick={() => {
              if (getPlatform() === 'android' || getPlatform() === 'ios') {
                setShowMobilePaywall(true);
              } else {
                setShowCrossPlatformModal(true);
              }
            }}
            className="w-full py-2.5 px-3 bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/30 rounded-xl font-sans text-[12.5px] font-semibold text-amber-800 dark:text-amber-300 cursor-pointer transition-all hover:bg-amber-500/20 flex items-center justify-between shadow-xs"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Upgrade to Pro Plan</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </button>
        )}

        <button
          onClick={() => {
            import('../utils/pdfExport').then(module => {
              module.exportToPDF(state);
            });
          }}
          className="w-full py-2 px-3 bg-white dark:bg-charcoal/15 border border-border/80 dark:border-border/20 rounded-xl font-sans text-[12.5px] font-medium text-charcoal/80 hover:text-sage-dark hover:bg-sage-pale/40 hover:border-sage/30 transition-all flex items-center gap-2.5 cursor-pointer text-left shadow-xs"
        >
          <FileDown className="w-3.5 h-3.5 text-charcoal/60" />
          <span>Export Care Plan PDF</span>
        </button>

        {!auth.currentUser ? (
          <div className="space-y-1.5 pt-1">
            {isApplePlatform() && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const user = await signInWithApple();
                  if (user) {
                    const restored = await restoreJourney(user.uid);
                    if (!restored && state.isSetup) {
                      await saveJourney(user.uid, state);
                    }
                  }
                } catch (e) {
                  console.error("Apple Sign-in failed", e);
                }
              }}
              className="w-full py-2 px-3 bg-black text-white rounded-xl font-sans text-[12px] font-semibold hover:bg-neutral-800 transition-all flex items-center gap-2 cursor-pointer text-left shadow-xs"
            >
              <AppleIcon className="w-4 h-4 shrink-0 text-white" />
              <span>Sign in with Apple</span>
            </button>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  const user = await signInWithGoogle();
                  if (user) {
                    const restored = await restoreJourney(user.uid);
                    if (!restored && state.isSetup) {
                      await saveJourney(user.uid, state);
                    }
                  }
                } catch (e) {
                  console.error("Google Sign-in failed", e);
                }
              }}
              className="w-full py-2 px-3 bg-white border border-border text-charcoal rounded-xl font-sans text-[12px] font-semibold hover:bg-cream transition-all flex items-center gap-2 cursor-pointer text-left shadow-xs"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-3.5 h-3.5 bg-white rounded-full p-0.5 shrink-0" />
              <span>Sign in with Google</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 bg-white dark:bg-charcoal/15 border border-border/80 dark:border-border/20 rounded-xl font-sans text-[12.5px] font-medium text-critical/85 hover:text-critical hover:bg-critical-bg hover:border-critical/30 transition-all flex items-center gap-2.5 cursor-pointer text-left shadow-xs"
          >
            <LogOut className="w-3.5 h-3.5 text-critical/80" />
            <span>Log Out</span>
          </button>
        )}
      </div>

      <ApplePaywallModal
        isOpen={showMobilePaywall}
        onClose={() => setShowMobilePaywall(false)}
        featureTitle="Our Pregnancy Pro"
      />

      <CrossPlatformUpgradeModal
        isOpen={showCrossPlatformModal}
        onClose={() => setShowCrossPlatformModal(false)}
      />
    </div>
  );
};
