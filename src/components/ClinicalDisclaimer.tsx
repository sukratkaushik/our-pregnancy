import React from 'react';
import { ShieldAlert, ExternalLink, BookOpen } from 'lucide-react';
import {
  APPLE_MEDICAL_DISCLAIMER,
  CitationTopic,
  getCitationsByTopic,
} from '../data/medicalCitations';

interface ClinicalDisclaimerProps {
  className?: string;
  compact?: boolean;
  topic?: CitationTopic;
  showSources?: boolean;
}

/**
 * Standardized Medical & Educational Guidance Disclaimer + Verifiable Citations Banner
 * Aligned with Apple App Store Review Guideline 1.4.1 (Safety: Physical Harm).
 */
export const ClinicalDisclaimer: React.FC<ClinicalDisclaimerProps> = ({
  className = '',
  compact = false,
  topic = 'general',
  showSources = true,
}) => {
  const citations = showSources ? getCitationsByTopic(topic) : [];

  return (
    <div
      role="note"
      aria-label="Medical Disclaimer and Sources"
      className={`bg-sage-pale/45 dark:bg-sage-dark/15 border border-sage/30 dark:border-sage/40 rounded-xl px-3.5 py-2.5 text-sage-dark dark:text-sage-light shadow-3xs transition-all space-y-1.5 ${
        compact ? 'text-[11px] py-2 px-3' : 'text-[11.5px] sm:text-[12px]'
      } ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <div className="w-6 h-6 rounded-lg bg-sage/15 dark:bg-sage/25 flex items-center justify-center shrink-0 text-sage-dark dark:text-sage mt-0.5">
          <ShieldAlert className="w-3.5 h-3.5 stroke-[2.2]" aria-hidden="true" />
        </div>
        <p className="leading-relaxed font-medium tracking-tight">
          <strong className="font-semibold text-charcoal dark:text-white mr-1">
            Medical Disclaimer:
          </strong>
          {APPLE_MEDICAL_DISCLAIMER}
        </p>
      </div>

      {showSources && citations.length > 0 && (
        <div className="pl-8.5 flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-charcoal/75 dark:text-stone-300">
            <BookOpen size={10} className="shrink-0" />
            <span>Sources:</span>
          </span>
          {citations.map((c) => (
            <a
              key={c.id}
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 dark:bg-stone-800/80 border border-sage/25 text-[10px] font-semibold text-sage-dark dark:text-sage-light hover:underline"
              title={`${c.org}: ${c.title}`}
            >
              <span>{c.org}: {c.title}</span>
              <ExternalLink size={9} className="shrink-0" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClinicalDisclaimer;
