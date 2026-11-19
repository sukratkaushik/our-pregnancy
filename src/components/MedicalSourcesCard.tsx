import React from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import {
  MedicalCitation,
  ALL_MEDICAL_CITATIONS,
  getCitationsByTopic,
  CitationTopic,
} from '../data/medicalCitations';

interface MedicalSourcesCardProps {
  citations?: MedicalCitation[];
  topic?: CitationTopic;
  compact?: boolean;
  full?: boolean;
  className?: string;
}

export const MedicalSourcesCard: React.FC<MedicalSourcesCardProps> = ({
  citations,
  topic = 'general',
  compact = false,
  full = false,
  className = '',
}) => {
  const list = full
    ? ALL_MEDICAL_CITATIONS
    : citations && citations.length > 0
      ? citations
      : getCitationsByTopic(topic);

  if (compact) {
    return (
      <div className={`flex flex-wrap items-center gap-1.5 ${className}`}>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-sage-dark dark:text-sage-light uppercase tracking-wide shrink-0">
          <BookOpen size={10} className="shrink-0" />
          <span>Sources:</span>
        </span>
        {list.map((c) => (
          <a
            key={c.id}
            href={c.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sage-pale/70 dark:bg-sage-dark/25 border border-sage/25 text-[10px] font-semibold text-sage-dark dark:text-sage-light hover:bg-sage-pale hover:underline transition-colors"
            title={`${c.org}: ${c.title}`}
          >
            <span>{c.org}</span>
            <ExternalLink size={9} className="shrink-0 opacity-80" />
          </a>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-2xl p-4 sm:p-5 space-y-3 shadow-3xs ${className}`}
    >
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-xl bg-sage/15 text-sage-dark flex items-center justify-center shrink-0">
          <BookOpen size={16} />
        </div>
        <div>
          <h4 className="font-serif font-bold text-charcoal dark:text-cream text-[15px] leading-tight">
            Medical Sources &amp; Citations
          </h4>
          <p className="text-[11px] text-medium dark:text-stone-400">
            Official clinical and nutritional reference guidelines used for educational content
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {list.map((c) => (
          <a
            key={c.id}
            href={c.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-cream/60 dark:bg-stone-800/70 border border-border/60 dark:border-stone-700 hover:border-sage/50 hover:bg-sage-pale/40 transition-all group"
          >
            <div className="min-w-0 flex-1">
              <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-sage-dark dark:text-sage-light bg-sage-pale/80 dark:bg-sage-dark/30 px-1.5 py-0.2 rounded mb-0.5">
                {c.org}
              </span>
              <p className="text-[12px] font-medium text-charcoal dark:text-stone-200 truncate group-hover:text-sage-dark">
                {c.title}
              </p>
            </div>
            <ExternalLink size={13} className="text-sage-dark shrink-0 opacity-75 group-hover:opacity-100" />
          </a>
        ))}
      </div>
    </div>
  );
};

export default MedicalSourcesCard;
