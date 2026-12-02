import React, { useState } from 'react';
import { usePlanner } from '../../store';
import { Sparkles, ShieldCheck, CheckCircle2, ChevronRight } from 'lucide-react';

const DAILY_KNOWLEDGE = [
  { myth: "You need to eat for two during pregnancy.", fact: "You only need about 300 extra calories a day in the second and third trimesters to support fetal development." },
  { myth: "You shouldn't exercise while pregnant.", fact: "Moderate exercise like prenatal walking, light yoga, or swimming is highly recommended by ACOG and NHS." },
  { myth: "Heartburn means your baby will have lots of hair.", fact: "Partially true! Elevated estrogen and progesterone relax the esophageal sphincter while simultaneously promoting fetal hair growth." },
  { myth: "You shouldn't drink any coffee while pregnant.", fact: "Clinical guidelines confirm up to 200mg of caffeine daily (one standard cup of coffee) is safe during pregnancy." },
  { myth: "Carrying high means it's a girl, carrying low means a boy.", fact: "Abdominal contour depends entirely on maternal abdominal wall tone, pelvic structure, and fetal presentation — not gender." },
  { myth: "Spicy food can trigger labor contractions.", fact: "There is no clinical evidence that spices induce labor; it may merely stimulate maternal gastric motility." },
  { myth: "You must exclusively sleep on your left side.", fact: "While left lateral positioning optimizes venous return, right-side sleeping is also medically safe and supported." },
];

export const DailyKnowledgeDrop: React.FC = () => {
  const { state, claimDailyKnowledge } = usePlanner();
  // If they already claimed today, reveal it by default
  const today = new Date().toISOString().split('T')[0];
  const hasClaimedToday = state.lastKnowledgeDropDate === today;
  const [isRevealed, setIsRevealed] = useState(hasClaimedToday);

  // Use day of the year to pick a consistent daily fact
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 1000 / 60 / 60 / 24);
  const knowledge = DAILY_KNOWLEDGE[dayOfYear % DAILY_KNOWLEDGE.length];

  const handleReveal = () => {
    setIsRevealed(true);
    if (!hasClaimedToday) {
      claimDailyKnowledge();
    }
  };

  return (
    <div className="bg-white/80 dark:bg-white/5 border border-border/70 dark:border-border/20 rounded-2xl p-5 md:p-6 shadow-3xs mb-6 transition-all">
      <div className="flex justify-between items-center mb-3">
        <div className="flex items-center gap-2 text-sage-dark dark:text-sage font-semibold tracking-wider uppercase text-[11px]">
          <ShieldCheck size={14} className="text-sage" />
          <span>Evidence-Based Clinical Insight</span>
        </div>

        {(state.dailyKnowledgeStreak || 0) > 0 && (
          <div className="flex items-center gap-1.5 bg-sage-pale/60 dark:bg-sage/10 px-2.5 py-1 rounded-full border border-sage/20 text-[11px] font-semibold text-sage-dark dark:text-sage">
            <CheckCircle2 size={12} className="text-sage" />
            <span>Day {state.dailyKnowledgeStreak} streak</span>
          </div>
        )}
      </div>

      <div className="bg-cream/50 dark:bg-charcoal/30 rounded-xl p-5 border border-border/50 dark:border-border/10 transition-all duration-300">
        {!isRevealed ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer group" onClick={handleReveal}>
            <div>
              <h3 className="font-serif text-[18px] font-medium text-charcoal dark:text-cream mb-1">
                Today's Obstetric Fact Check
              </h3>
              <p className="text-[13px] text-charcoal/65 dark:text-cream/70 leading-relaxed">
                Tap to explore today's evidence-based guideline and dispel common maternal myths.
              </p>
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 self-start md:self-auto px-3.5 py-1.5 rounded-lg text-[12px] font-semibold bg-white dark:bg-white/10 text-sage-dark dark:text-sage border border-border/70 dark:border-border/20 group-hover:border-sage/40 group-hover:bg-sage-pale/40 transition-all shadow-3xs shrink-0"
            >
              <span>Review Insight</span>
              <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        ) : (
          <div className="space-y-3.5 text-left">
            <div>
              <div className="inline-block text-[9.5px] font-bold tracking-wider uppercase text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 px-2 py-0.5 rounded border border-rose-200/50 mb-1.5">
                Common Myth
              </div>
              <p className="font-serif text-[16px] font-semibold text-charcoal dark:text-cream leading-snug">
                "{knowledge.myth}"
              </p>
            </div>
            <div className="pt-3 border-t border-border/50 dark:border-border/10">
              <div className="inline-block text-[9.5px] font-bold tracking-wider uppercase text-sage-dark dark:text-sage bg-sage-pale/80 dark:bg-sage/15 px-2 py-0.5 rounded border border-sage/20 mb-1.5">
                Clinical Evidence
              </div>
              <p className="text-[13.5px] text-charcoal/80 dark:text-cream/85 leading-relaxed font-sans">
                {knowledge.fact}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
