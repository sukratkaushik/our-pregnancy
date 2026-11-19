import React, { useState } from 'react';
import {
  Sparkles, Send, Camera, Baby, Plane, HelpCircle,
  CheckCircle2, RefreshCw, Wind, ArrowRight,
  ShieldCheck, ChevronRight, Star, ExternalLink, Crown
} from 'lucide-react';
import { triggerHaptic } from '../../../utils/nativeBridge';
import { hasProAccess } from '../../../utils/monetizationConfig';
import { isGeminiSupported, callGeminiChat } from '../../../utils/geminiClient';
import { functions } from '../../../firebase';
import { httpsCallable } from 'firebase/functions';
import { usePlanner } from '../../../store';
import Markdown from 'react-markdown';
import { PREGNANCY_MYTHS, getMythSourceUrl } from '../../../data/pregnancyMyths';
import { ClinicalDisclaimer } from '../../ClinicalDisclaimer';
import { MedicalSourcesCard } from '../../MedicalSourcesCard';
import { getCitationsForText, APPLE_MEDICAL_DISCLAIMER } from '../../../data/medicalCitations';

interface SmartAiTabProps {
  onOpenTool: (toolId: string) => void;
  onRequestUpgrade?: (featureTitle: string) => void;
  pinnedIds?: string[];
  onTogglePin?: (toolId: string) => void;
}

export const SmartAiTab: React.FC<SmartAiTabProps> = ({
  onOpenTool,
  onRequestUpgrade,
  pinnedIds = [],
  onTogglePin,
}) => {
  const { state } = usePlanner();
  const isPro = hasProAccess(state);

  const isPinned = (toolId: string) => {
    if (!pinnedIds) return false;
    if (toolId === 'breathing') {
      return pinnedIds.includes('breathing') || pinnedIds.includes('garbhsanskar');
    }
    return pinnedIds.includes(toolId);
  };
  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; time: string }>>([
    {
      sender: 'ai',
      text: `Namaste! 🌸 How can I help you today? Ask about pregnancy nutrition, trimester changes, or daily wellness.\n\n*${APPLE_MEDICAL_DISCLAIMER}*`,
      time: 'Just now',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Day-of-year rotation so mother automatically gets a fresh myth daily (out of 50)
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  const initialMythIndex = dayOfYear % PREGNANCY_MYTHS.length;

  const [currentMythIndex, setCurrentMythIndex] = useState(initialMythIndex);
  const [isMythRevealed, setIsMythRevealed] = useState(false);

  const activeMyth = PREGNANCY_MYTHS[currentMythIndex] || PREGNANCY_MYTHS[0];

  const quickPrompts = [
    { label: '🥥 Tender Coconut', q: 'Is tender coconut water safe in pregnancy and what are its benefits?' },
    { label: '🥭 Ripe Mangoes', q: 'Can I eat ripe mangoes during pregnancy? What is the safe portion?' },
    { label: '🦵 Leg Cramps', q: 'How can I quickly relieve nocturnal leg cramps in pregnancy?' },
    { label: '🩺 Braxton Hicks', q: 'How do I tell the difference between Braxton Hicks and real labor contractions?' },
    { label: '🥬 Iron Foods', q: 'What are the best vegetarian iron-rich foods for pregnancy?' },
    { label: '✈️ Travel & Flying', q: 'Is it safe to travel or fly during this trimester?' },
  ];

  const handleSendMessage = async (textToSend?: string) => {
    if (!isPro) {
      triggerHaptic('medium');
      onRequestUpgrade?.('Ask OPIN AI');
      return;
    }
    const text = textToSend || inputText;
    if (!text.trim() || isLoading) return;

    triggerHaptic('light');
    const userMsg = text.trim();
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [...prev, { sender: 'user', text: userMsg, time: timeNow }]);
    if (!textToSend) setInputText('');
    setIsLoading(true);

    try {
      const smartSystemPrompt = `You are OPIN AI, an educational maternal wellness companion aligned with published guidance from ACOG (https://www.acog.org/womens-health/pregnancy), WHO (https://www.who.int/publications/i/item/9789241549912), NHS (https://www.nhs.uk/pregnancy/), and ICMR-NIN (https://www.nin.res.in/).
When answering pregnancy questions:
1. Provide a clear, supportive Educational Summary first (never diagnose or prescribe medication).
2. Outline key maternal wellness considerations and general nutrition/comfort notes using clean bullet points.
3. Cite at least 1 relevant official guideline link using exact Markdown links (e.g., [ACOG](https://www.acog.org/womens-health/pregnancy), [NHS](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/), [WHO](https://www.who.int/health-topics/maternal-health), [ICMR-NIN](https://www.nin.res.in/)).
4. Always remind the user to seek a doctor’s or midwife’s advice in addition to using this app and before making any medical decisions.`;

      let replyContent = '';

      if (isGeminiSupported()) {
        try {
          const geminiRes = await callGeminiChat({
            message: userMsg,
            dueDate: state.dueDate,
            systemPrompt: smartSystemPrompt
          });
          replyContent = geminiRes.reply;
        } catch (geminiErr) {
          console.warn("Gemini iOS SmartAiTab failed, falling back to server:", geminiErr);
        }
      }

      if (!replyContent) {
        const chatCallable = httpsCallable(functions, 'chatWithAI');
        const response = await chatCallable({
          message: userMsg,
          dueDate: state.dueDate,
          systemPrompt: smartSystemPrompt,
        });
        const result = response.data as { reply: string };
        replyContent = result.reply;
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: replyContent || 'Thank you for your question. Always seek a doctor’s advice in addition to using this app and before making any medical decisions.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      triggerHaptic('success');
    } catch (err: any) {
      console.warn('AI request fallback:', err);
      let fallbackText = `### 📋 Educational Wellness Overview\n\n**General Guidance:** Maintain balanced whole-food nutrition and daily hydration throughout your trimester.\n\n- **Hydration & Nutrition:** Incorporate fresh fruits, cooked vegetables, whole grains, and adequate fluids ([NHS Pregnancy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).\n- **Routine Antenatal Care:** Share persistent questions at your scheduled prenatal checkup ([WHO Antenatal Care](https://www.who.int/publications/i/item/9789241549912)).\n\n*Always seek a doctor’s advice in addition to using this app and before making any medical decisions.*`;
      
      const lower = userMsg.toLowerCase();
      if (lower.includes('coconut')) {
        fallbackText = `### 📋 Educational Guide: Tender Coconut Water\n\n**General Info:** Fresh tender coconut water is a natural, hydrating beverage commonly enjoyed across pregnancy.\n\n- **Hydration & Electrolytes:** Naturally provides potassium and magnesium supporting daily fluid balance ([NHS Healthy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).\n- **Moderate Intake:** Enjoy 1 fresh glass (~250 ml) as part of balanced daily fluids ([ICMR-NIN Guidelines](https://www.nin.res.in/)).\n- **Blood Sugar Consideration:** If you are monitoring gestational diabetes, account for natural carbohydrates ([ACOG Gestational Diabetes](https://www.acog.org/womens-health/faqs/gestational-diabetes)).\n\n*Always seek a doctor’s advice in addition to using this app and before making any medical decisions.*`;
      } else if (lower.includes('mango')) {
        fallbackText = `### 📋 Educational Guide: Ripe Mangoes\n\n**General Info:** Thoroughly washed, ripe mango can be enjoyed in moderation as part of a varied prenatal diet.\n\n- **Nutrients:** Source of Vitamin A, Vitamin C, and dietary fiber ([NHS Healthy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).\n- **Portion Awareness:** 1/2 to 1 medium ripe fruit, paired with protein or nuts for steady energy ([ICMR-NIN Guidelines](https://www.nin.res.in/)).\n- **Blood Sugar Consideration:** If tracking gestational diabetes, discuss fruit portions with your care team ([ACOG Gestational Diabetes](https://www.acog.org/womens-health/faqs/gestational-diabetes)).\n\n*Always seek a doctor’s advice in addition to using this app and before making any medical decisions.*`;
      } else if (lower.includes('cramp')) {
        fallbackText = `### 📋 Educational Guide: Nighttime Leg Cramps\n\n**General Info:** Calf cramps are common in the second and third trimesters ([NHS Common Symptoms](https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/)).\n\n- **Gentle Stretching:** Flex your toes upward toward your shin and massage the calf gently.\n- **Prevention Habits:** Stay hydrated and consider gentle prenatal movement ([ACOG Exercise FAQ](https://www.acog.org/womens-health/faqs/exercise-during-pregnancy)).\n- **When to Contact a Doctor:** Seek prompt medical care if you notice persistent one-sided swelling, redness, or warmth ([ACOG Pregnancy Guide](https://www.acog.org/womens-health/pregnancy)).\n\n*Always seek a doctor’s advice in addition to using this app and before making any medical decisions.*`;
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: fallbackText,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNextMyth = () => {
    triggerHaptic('light');
    setIsMythRevealed(false);
    setCurrentMythIndex((prev) => (prev + 1) % PREGNANCY_MYTHS.length);
  };

  return (
    <div className="space-y-4 pb-32 animate-in fade-in duration-200">
      {/* Apple Guideline 1.4.1 Medical Disclaimer & Sources Banner */}
      <ClinicalDisclaimer topic="general" compact />

      {/* 1. Pregnancy Myth Buster Card (Top Spotlight with 50+ Humorous & Evidence-Based Myths) */}
      <div className="bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-3xl p-4 sm:p-5 shadow-xs">
        {/* Header with Counter and Next button */}
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-gold-dark dark:text-gold bg-gold-pale dark:bg-gold-dark/20 px-2.5 py-0.5 rounded-full border border-gold/30 flex items-center gap-1">
              <HelpCircle size={12} className="text-gold-dark dark:text-gold" />
              Daily Myth Buster
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold text-medium dark:text-stone-400 bg-cream dark:bg-stone-800 px-2 py-0.5 rounded-full border border-border/60">
              #{currentMythIndex + 1} of {PREGNANCY_MYTHS.length}
            </span>
            <button
              type="button"
              onClick={handleNextMyth}
              className="text-[11px] font-bold text-charcoal dark:text-cream hover:text-gold-dark bg-cream dark:bg-stone-800 hover:bg-gold-pale/60 px-2.5 py-0.5 rounded-full border border-border/80 flex items-center gap-1 active:scale-95 transition-all cursor-pointer"
              title="Next Myth"
            >
              <span>Next</span>
              <RefreshCw size={10.5} />
            </button>
          </div>
        </div>

        {/* The Myth Content */}
        <div className="p-3.5 bg-cream/70 dark:bg-stone-800/80 rounded-2xl border border-border/60 dark:border-stone-700/80 space-y-2">
          <div>
            <span className="text-[9.5px] font-bold text-critical uppercase tracking-wider block mb-1">
              Popular Myth:
            </span>
            <p className="font-serif font-bold text-[14px] text-charcoal dark:text-cream leading-snug">
              "{activeMyth.myth}"
            </p>
          </div>

          {/* Witty Humor Punchline */}
          {activeMyth.humor && (
            <div className="bg-white dark:bg-stone-900 rounded-xl px-3 py-1.5 border border-border/70 dark:border-stone-700 text-[11.5px] text-charcoal/90 dark:text-cream/90 leading-snug flex items-start gap-1.5 shadow-3xs">
              <span className="shrink-0 text-base leading-none">😄</span>
              <span className="italic">{activeMyth.humor}</span>
            </div>
          )}

          {/* Reveal Science-Backed Fact Section */}
          {isMythRevealed ? (
            <div className="pt-2.5 border-t border-border/60 dark:border-stone-700 animate-in fade-in duration-200 space-y-1.5">
              <span className="text-[10px] font-bold text-sage-dark dark:text-sage-light uppercase flex items-center gap-1">
                <CheckCircle2 size={13} className="shrink-0 text-sage" />
                Evidence-Backed Fact:
              </span>
              <p className="text-[12px] text-charcoal/90 dark:text-stone-200 leading-relaxed font-normal">
                {activeMyth.truth}
              </p>
              <div className="pt-1 flex items-center justify-between text-[10px] text-medium dark:text-stone-400">
                <a
                  href={getMythSourceUrl(activeMyth.factCheck)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 italic truncate text-sage-dark dark:text-sage-light hover:underline font-medium"
                >
                  <span>Source: {activeMyth.factCheck}</span>
                  <ExternalLink size={10} className="shrink-0" />
                </a>
                <span className="text-sage-dark dark:text-sage-light font-semibold shrink-0 ml-2">✓ Cited</span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setIsMythRevealed(true);
              }}
              className="mt-1 w-full py-2 bg-sage hover:bg-sage-dark text-white text-[12px] font-bold rounded-xl shadow-2xs transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>Reveal Science-Backed Fact</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      </div>

      {/* 2. AI Nutrition & Meal Guide (AI Food & Calorie Scanner) */}
      <div className="bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-3xl p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-sage-dark bg-sage-pale/90 dark:bg-sage-dark/30 dark:text-sage-light px-2.5 py-0.5 rounded-full inline-block border border-sage/20">
                AI Nutrition &amp; Meal Guide
              </span>
              {!isPro && (
                <button
                  type="button"
                  onClick={() => onRequestUpgrade?.('AI Food & Calorie Guide')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[9.5px] font-extrabold uppercase tracking-wide cursor-pointer"
                >
                  <Crown size={10} className="text-amber-700" />
                  <span>PRO</span>
                </button>
              )}
            </div>
            <h3 className="font-serif font-bold text-charcoal dark:text-cream text-[16px] leading-tight truncate">
              AI Food & Calorie Guide
            </h3>
            <p className="text-[12px] text-medium dark:text-stone-400 mt-0.5 line-clamp-2">
              Instant meal calories, prenatal nutrients, barcode lookup, and trimester safety guide.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  onTogglePin('foodscanner');
                }}
                className={`w-10 h-10 flex items-center justify-center rounded-2xl transition-all shrink-0 cursor-pointer active:scale-90 ${
                  isPinned('foodscanner')
                    ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 shadow-3xs'
                    : 'text-stone-300 hover:text-amber-500 hover:bg-amber-50/60 border border-border/70 bg-cream/40'
                }`}
                aria-label={isPinned('foodscanner') ? 'Unpin from Today page' : 'Pin to Today page'}
                title={isPinned('foodscanner') ? 'Pinned to Today page' : 'Add to Today page'}
              >
                <Star
                  size={18}
                  className={isPinned('foodscanner') ? 'fill-amber-400 stroke-amber-500' : 'stroke-stone-400'}
                />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onOpenTool('foodscanner');
              }}
              className="w-10 h-10 rounded-2xl bg-charcoal text-white flex items-center justify-center shadow-xs hover:bg-charcoal/90 active:scale-95 transition-all shrink-0 cursor-pointer"
              aria-label="Scan Meal"
              title="Open Food Scanner"
            >
              <Camera size={19} />
            </button>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-border/60 dark:border-stone-800 flex items-center justify-between text-[11.5px]">
          <a
            href="https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sage-dark dark:text-sage-light font-semibold flex items-center gap-1 hover:underline"
          >
            <ShieldCheck size={14} className="text-sage shrink-0" />
            <span>NHS &amp; ICMR-NIN Nutrition Sources</span>
            <ExternalLink size={11} className="shrink-0" />
          </a>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onOpenTool('foodscanner');
            }}
            className="text-sage-dark dark:text-sage-light font-bold hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <span>Open Scanner</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* 3. Interactive AI Maternal Chat Companion */}
      <div className="bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-border/60 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-sage/15 text-sage-dark dark:bg-sage-dark/30 dark:text-sage-light flex items-center justify-center">
              <Sparkles size={16} className="stroke-[2.2]" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-charcoal dark:text-cream text-[14.5px] leading-tight">
                Ask OPIN AI
              </h3>
              <span className="text-[10.5px] text-medium dark:text-stone-400 font-medium">
                Educational maternal wellness guide • With medical citations
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isPro ? (
              <span className="text-[10px] font-bold text-sage-dark bg-sage-pale px-2.5 py-0.5 rounded-full border border-sage/20">
                Active
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  onRequestUpgrade?.('Ask OPIN AI');
                }}
                className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-900 bg-amber-100 hover:bg-amber-200 px-2.5 py-0.5 rounded-full border border-amber-300/70 cursor-pointer"
              >
                <Crown size={10} className="text-amber-700" />
                <span>PRO</span>
              </button>
            )}
            {onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  onTogglePin('askourpregnancy');
                }}
                className={`w-8 h-8 flex items-center justify-center rounded-xl transition-all shrink-0 cursor-pointer active:scale-90 ${
                  isPinned('askourpregnancy')
                    ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 shadow-3xs'
                    : 'text-stone-300 hover:text-amber-500 hover:bg-amber-50/60 border border-border/60 bg-cream/40'
                }`}
                aria-label={isPinned('askourpregnancy') ? 'Unpin from Today page' : 'Pin to Today page'}
                title={isPinned('askourpregnancy') ? 'Pinned to Today page' : 'Add to Today page'}
              >
                <Star
                  size={15}
                  className={isPinned('askourpregnancy') ? 'fill-amber-400 stroke-amber-500' : 'stroke-stone-400'}
                />
              </button>
            )}
          </div>
        </div>

        {/* Message Bubble Stream */}
        <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1 custom-scrollbar">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl p-3.5 text-[12.5px] leading-relaxed shadow-3xs ${
                  m.sender === 'user'
                    ? 'bg-sage text-white rounded-tr-xs'
                    : 'bg-white dark:bg-stone-800 text-charcoal dark:text-cream rounded-tl-xs border border-border/80 dark:border-stone-700 border-l-[3px] border-l-sage space-y-1.5'
                }`}
              >
                {m.sender === 'user' ? (
                  <div className="whitespace-pre-wrap">{m.text}</div>
                ) : (
                  <div>
                    <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-border/50 dark:border-stone-700 text-[11px]">
                      <div className="flex items-center gap-1.5 text-sage-dark font-semibold">
                        <Sparkles size={12} className="text-sage shrink-0" />
                        <span>OPIN AI Wellness Guide</span>
                      </div>
                      <span className="text-[9.5px] text-light whitespace-nowrap">Educational • Cited</span>
                    </div>
                    <div className="prose prose-sm max-w-none text-[12.5px] leading-relaxed space-y-1 text-charcoal/95 dark:text-stone-200">
                      <Markdown
                        components={{
                          a: ({ node, ...props }) => (
                            <a
                              {...props}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sage-dark dark:text-sage-light underline font-semibold"
                            />
                          ),
                        }}
                      >
                        {m.text}
                      </Markdown>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-border/50 dark:border-stone-700 space-y-1.5">
                      <MedicalSourcesCard citations={getCitationsForText(m.text)} compact />
                      <div className="flex items-center justify-between text-[10px] text-light">
                        <span className="flex items-center gap-1 text-sage-dark">
                          <ShieldCheck size={11} className="text-sage shrink-0" /> 100% Private
                        </span>
                        <span>Seek a doctor’s advice before medical decisions</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <span className="text-[9.5px] text-light mt-0.5 px-1">{m.time}</span>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-stone-800 rounded-2xl rounded-tl-xs p-3 text-[12px] text-charcoal/80 dark:text-stone-300 flex items-center gap-2 border border-border/70 dark:border-stone-700 border-l-[3px] border-l-sage shadow-2xs">
                <RefreshCw size={13} className="animate-spin text-sage-dark" />
                <span>Checking maternal wellness sources...</span>
              </div>
            </div>
          )}
        </div>

        {/* 1-Tap Quick Prompt Chips */}
        <div className="mt-2.5 pt-2 border-t border-border/60 flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt.label}
              type="button"
              onClick={() => handleSendMessage(prompt.q)}
              className="px-2.5 py-1 bg-white hover:bg-sage-pale/60 active:scale-95 text-charcoal border border-border/80 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer shadow-3xs"
            >
              {prompt.label}
            </button>
          ))}
        </div>

        {/* Chat Input Bar */}
        <div
          onClick={() => {
            if (!isPro) {
              triggerHaptic('medium');
              onRequestUpgrade?.('Ask OPIN AI');
            }
          }}
          className="mt-2 flex items-center gap-1.5 bg-white dark:bg-stone-800 border border-border/90 dark:border-stone-700 focus-within:border-sage focus-within:ring-2 focus-within:ring-sage/20 rounded-2xl px-2 py-1 transition-all shadow-3xs"
        >
          <input
            type="text"
            value={isPro ? inputText : ''}
            readOnly={!isPro}
            onChange={(e) => {
              if (!isPro) return;
              setInputText(e.target.value);
            }}
            onFocus={(e) => {
              if (!isPro) {
                e.currentTarget.blur();
                triggerHaptic('medium');
                onRequestUpgrade?.('Ask OPIN AI');
              }
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={isPro ? 'Ask about diet, scans, symptoms...' : 'Upgrade to Pro to ask OPIN AI...'}
            className="flex-1 bg-transparent border-0 focus:outline-none focus:ring-0 text-[12.5px] text-charcoal dark:text-cream placeholder:text-medium/60 py-1 px-1.5 leading-relaxed"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSendMessage();
            }}
            disabled={isPro ? (!inputText.trim() || isLoading) : false}
            className="p-2 bg-sage text-white rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-sage-dark active:scale-95 transition-all cursor-pointer shrink-0 shadow-3xs"
            aria-label="Send message"
          >
            <Send size={14} />
          </button>
        </div>
      </div>

      {/* 4. Full-Width Rectangular Tool Cards (End-to-End, Clean & Clutter-Free) */}
      <div className="space-y-2.5">
        {/* AI Baby Names */}
        <div className="w-full bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs hover:border-blush dark:hover:border-stone-700 transition-all">
          <div
            onClick={() => {
              triggerHaptic('light');
              onOpenTool('babynames');
            }}
            className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer group active:scale-[0.99] transition-transform text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-blush-pale dark:bg-stone-800 text-terracotta dark:text-cream flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform border border-blush/40">
              <Baby size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="font-bold text-charcoal dark:text-cream text-[13.5px] leading-tight group-hover:text-terracotta transition-colors">
                  AI Baby Names
                </h4>
                {!isPro && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[9px] font-extrabold uppercase">
                    <Crown size={9} className="text-amber-700" />
                    PRO
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-medium dark:text-stone-400 mt-0.5 truncate">
                Vedic, modern & culturally curated names with meanings
              </p>
            </div>
            <ChevronRight size={18} className="text-medium/50 group-hover:text-charcoal group-hover:translate-x-0.5 transition-all ml-1 shrink-0" />
          </div>

          <div className="flex items-center shrink-0 ml-2">
            {onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('medium');
                  onTogglePin('babynames');
                }}
                className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all shrink-0 cursor-pointer active:scale-90 ${
                  isPinned('babynames')
                    ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 shadow-3xs'
                    : 'text-stone-300 hover:text-amber-500 hover:bg-amber-50/60 border border-border/60 bg-cream/30'
                }`}
                aria-label={isPinned('babynames') ? 'Unpin from Today page' : 'Pin to Today page'}
                title={isPinned('babynames') ? 'Pinned to Today page' : 'Add to Today page'}
              >
                <Star
                  size={16}
                  className={isPinned('babynames') ? 'fill-amber-400 stroke-amber-500' : 'stroke-stone-400'}
                />
              </button>
            )}
          </div>
        </div>

        {/* Garbh Sanskar */}
        <div className="w-full bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs hover:border-sage dark:hover:border-stone-700 transition-all">
          <div
            onClick={() => {
              triggerHaptic('light');
              onOpenTool('breathing');
            }}
            className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer group active:scale-[0.99] transition-transform text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-sage-pale dark:bg-sage-dark/30 text-sage-dark dark:text-sage-light flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform border border-sage/40">
              <Wind size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="font-bold text-charcoal dark:text-cream text-[13.5px] leading-tight group-hover:text-sage-dark dark:group-hover:text-sage-light transition-colors">
                  Garbh Sanskar
                </h4>
                {!isPro && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[9px] font-extrabold uppercase">
                    <Crown size={9} className="text-amber-700" />
                    PRO
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-medium dark:text-stone-400 mt-0.5 truncate">
                Pranayama breathing techniques, mindful bonding & ragas
              </p>
            </div>
            <ChevronRight size={18} className="text-medium/50 group-hover:text-sage-dark group-hover:translate-x-0.5 transition-all ml-1 shrink-0" />
          </div>

          <div className="flex items-center shrink-0 ml-2">
            {onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('medium');
                  onTogglePin('breathing');
                }}
                className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all shrink-0 cursor-pointer active:scale-90 ${
                  isPinned('breathing')
                    ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 shadow-3xs'
                    : 'text-stone-300 hover:text-amber-500 hover:bg-amber-50/60 border border-border/60 bg-cream/30'
                }`}
                aria-label={isPinned('breathing') ? 'Unpin from Today page' : 'Pin to Today page'}
                title={isPinned('breathing') ? 'Pinned to Today page' : 'Add to Today page'}
              >
                <Star
                  size={16}
                  className={isPinned('breathing') ? 'fill-amber-400 stroke-amber-500' : 'stroke-stone-400'}
                />
              </button>
            )}
          </div>
        </div>

        {/* Travel Guide */}
        <div className="w-full bg-white dark:bg-stone-900 border border-border/80 dark:border-stone-800 rounded-2xl p-3.5 flex items-center justify-between shadow-2xs hover:border-gold dark:hover:border-stone-700 transition-all">
          <div
            onClick={() => {
              triggerHaptic('light');
              onOpenTool('travel');
            }}
            className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer group active:scale-[0.99] transition-transform text-left"
          >
            <div className="w-10 h-10 rounded-xl bg-gold-pale dark:bg-stone-800 text-gold-dark dark:text-gold flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform border border-gold/40">
              <Plane size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="font-bold text-charcoal dark:text-cream text-[13.5px] leading-tight group-hover:text-gold-dark dark:group-hover:text-gold transition-colors">
                  Travel Guide
                </h4>
                {!isPro && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70 text-[9px] font-extrabold uppercase">
                    <Crown size={9} className="text-amber-700" />
                    PRO
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-medium dark:text-stone-400 mt-0.5 truncate">
                Trimester travel clearance, flying rules & road safety
              </p>
            </div>
            <ChevronRight size={18} className="text-medium/50 group-hover:text-gold-dark group-hover:translate-x-0.5 transition-all ml-1 shrink-0" />
          </div>

          <div className="flex items-center shrink-0 ml-2">
            {onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('medium');
                  onTogglePin('travel');
                }}
                className={`w-9 h-9 flex items-center justify-center rounded-xl transition-all shrink-0 cursor-pointer active:scale-90 ${
                  isPinned('travel')
                    ? 'text-amber-500 bg-amber-50 hover:bg-amber-100 border border-amber-200/70 shadow-3xs'
                    : 'text-stone-300 hover:text-amber-500 hover:bg-amber-50/60 border border-border/60 bg-cream/30'
                }`}
                aria-label={isPinned('travel') ? 'Unpin from Today page' : 'Pin to Today page'}
                title={isPinned('travel') ? 'Pinned to Today page' : 'Add to Today page'}
              >
                <Star
                  size={16}
                  className={isPinned('travel') ? 'fill-amber-400 stroke-amber-500' : 'stroke-stone-400'}
                />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
