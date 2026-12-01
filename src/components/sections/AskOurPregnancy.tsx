import React, { useState, useEffect, useRef, useMemo } from 'react';
import { usePlanner } from '../../store';
import { db } from '../../db';
import Markdown from 'react-markdown';
import { Send, Loader2, Sparkles, Paperclip, X, ShieldCheck, Crown } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase';
import { isPregnancyRelated } from '../../utils/pregnancyClassifier';
import { AiConsentPrompt, isAiConsentBlocked } from '../AiConsentPrompt';
import { triggerHaptic } from '../../utils/nativeBridge';
import { hasProAccess } from '../../utils/monetizationConfig';
import { ProUpgradeModal } from '../ProUpgradeModal';
import { isGeminiSupported, callGeminiChat } from '../../utils/geminiClient';
import { checkAndIncrementFairUse } from '../../utils/fairUseLimiter';
import { ContextBanner } from '../ContextBanner';
import { ClinicalDisclaimer } from '../ClinicalDisclaimer';
import { MedicalSourcesCard } from '../MedicalSourcesCard';
import { getCitationsForText, APPLE_MEDICAL_DISCLAIMER } from '../../data/medicalCitations';

function getLocalClinicalGuidance(query: string, weekStr: string): string {
  const q = query.toLowerCase();

  if (q.includes('coconut')) {
    return `### 📋 Educational Summary
Fresh tender coconut water is a hydrating beverage commonly enjoyed across trimesters as part of a balanced prenatal diet.

### 🔬 Key Nutritional Considerations
- **Natural Hydration & Electrolytes:** Provides potassium and magnesium to support daily hydration ([NHS Healthy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).
- **Gentle on Digestion:** Mild alkaline properties help soothe occasional acidity or morning nausea ([ACOG Morning Sickness FAQ](https://www.acog.org/womens-health/faqs/morning-sickness-nausea-and-vomiting-of-pregnancy)).

### 💡 Practical Wellness Tips
- **Moderate Portion:** 1 fresh green coconut (250–300 ml) per day within total daily fluids ([ICMR-NIN Guidelines](https://www.nin.res.in/)).
- **Blood Sugar Awareness:** If you are monitoring gestational diabetes, account for natural carbohydrates ([ACOG Gestational Diabetes](https://www.acog.org/womens-health/faqs/gestational-diabetes)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('mango')) {
    return `### 📋 Educational Summary
Thoroughly washed, naturally ripened mangoes can be enjoyed in moderation as part of a balanced prenatal diet.

### 🔬 Key Nutritional Considerations
- **Vitamins A & C:** Supports balanced maternal nutrition and provides dietary fiber ([NHS Healthy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).
- **Food Hygiene:** Always wash outer skin thoroughly before cutting and enjoy fresh portions ([NHS Foods to Avoid](https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/)).

### 💡 Practical Wellness Tips
- **Portion Awareness:** 1/2 to 1 medium ripe mango per day (approx. 100–150g), paired with protein or nuts ([ICMR-NIN Guidelines](https://www.nin.res.in/)).
- **Blood Sugar Consideration:** If monitoring gestational diabetes, confirm carbohydrate portions with your doctor ([ACOG Gestational Diabetes](https://www.acog.org/womens-health/faqs/gestational-diabetes)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('cramp') || q.includes('leg')) {
    return `### 📋 Educational Summary
Leg cramps are common during the second and third trimesters due to circulatory shifts and physical load ([NHS Common Symptoms](https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/)).

### 🔬 Comfort & Relief Measures
- **Gentle Stretching:** Flex your toes upward toward your shin and gently massage the calf muscle.
- **Stay Active & Hydrated:** Light daily walks, hydration, and gentle stretches may help ease discomfort ([ACOG Exercise FAQ](https://www.acog.org/womens-health/faqs/exercise-during-pregnancy)).

### 💡 When to Consult Your Doctor
- Seek prompt medical evaluation if calf discomfort is accompanied by one-sided swelling, redness, or warmth ([ACOG Pregnancy Guide](https://www.acog.org/womens-health/pregnancy)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('braxton') || q.includes('contraction')) {
    return `### 📋 Educational Summary
Understanding the difference between practice contractions (Braxton Hicks) and true labor signs helps you know when to contact your maternity unit ([ACOG Labor Guide](https://www.acog.org/womens-health/faqs/how-to-tell-when-labor-begins)).

### 🔬 Key Comparison
- **Braxton Hicks:** Irregular, non-progressive, often ease when changing position or drinking water.
- **True Labor Contractions:** Regular intervals that gradually grow closer, longer, and stronger ([NHS Signs of Labour](https://www.nhs.uk/pregnancy/labour-and-birth/signs-of-labour/signs-that-labour-has-begun/)).

### 💡 When to Seek Medical Care
- Contact your obstetrician or midwife promptly if contractions follow regular patterns (e.g. 5-1-1), or if you have bleeding or sudden fluid leakage ([ACOG Labor Guide](https://www.acog.org/womens-health/faqs/how-to-tell-when-labor-begins)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('iron') || q.includes('spinach') || q.includes('food') || q.includes('diet') || q.includes('veg')) {
    return `### 📋 Educational Summary
A balanced, iron- and folate-rich prenatal diet supports maternal energy and healthy baby development ([NHS Healthy Diet](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)).

### 🔬 Nutrient-Dense Food Examples
- **Plant-Based Iron Sources:** Spinach, fenugreek leaves, lentils (dal), chickpeas, and whole grains ([ICMR-NIN Guidelines](https://www.nin.res.in/)).
- **Pairing Tips:** Vitamin C sources (like lemon juice or oranges) support plant-based iron absorption, while tea/coffee taken separately avoids absorption interference.

### 💡 Practical Reminder
- Discuss personalized iron or supplement dosages directly with your obstetrician ([WHO Antenatal Care](https://www.who.int/publications/i/item/9789241549912)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('travel') || q.includes('fly') || q.includes('flight') || q.includes('trip') || q.includes('car')) {
    return `### 📋 Educational Summary
Many expectant parents find the second trimester (14–28 weeks) most comfortable for planned travel ([ACOG Travel FAQ](https://www.acog.org/womens-health/faqs/travel-during-pregnancy)).

### 🔬 Travel Planning Considerations
- **Airline Policies:** Check carrier cutoffs (commonly 28–36 weeks) and obtain a fit-to-travel note from your OB-GYN as requested.
- **Movement & Seatbelts:** Walk briefly every 60–90 minutes, stay hydrated, and fasten lap belts low under your bump across pelvic bones ([NHS Pregnancy Guide](https://www.nhs.uk/pregnancy/)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('papaya')) {
    return `### 📋 Educational Summary
Food hygiene and ripeness matter for papaya during pregnancy ([NHS Foods to Avoid](https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/)).

### 🔬 Food Safety Notes
- **Unripe Green Papaya:** Commonly advised against during pregnancy due to concentrated papain/latex content.
- **Ripe Yellow Papaya:** Washed, ripe yellow papaya provides vitamins and fiber when eaten in modest portions ([ICMR-NIN Guidelines](https://www.nin.res.in/)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('saffron') || q.includes('kesar')) {
    return `### 📋 Educational Summary
Culinary amounts of saffron (a pinch in warm milk or dishes) are commonly used in traditional diets.

### 🔬 Balanced Wellness Notes
- Saffron contains mild antioxidants and aroma, while baby’s complexion is determined strictly by parental genetics ([ACOG Pregnancy Guide](https://www.acog.org/womens-health/pregnancy)).
- Avoid concentrated herbal extracts or high-dose supplements unless specifically advised by your doctor ([WHO Maternal Health](https://www.who.int/health-topics/maternal-health)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  if (q.includes('scan') || q.includes('ultrasound') || q.includes('tiffa') || q.includes('nt')) {
    return `### 📋 Educational Summary
Routine antenatal visits and ultrasound milestones help your doctor monitor fetal development across trimesters ([ACOG Routine Tests](https://www.acog.org/womens-health/faqs/routine-tests-during-pregnancy)).

### 🔬 Standard Milestone Overview
- **Dating Check (First Trimester):** Confirms estimated due date and early progress.
- **NT Screening (Wk 11–13):** Routine first-trimester screening discussed with your care team.
- **Anomaly Scan (Wk 18–20):** Mid-pregnancy detailed anatomy scan ([NHS Pregnancy Guide](https://www.nhs.uk/pregnancy/)).

*${APPLE_MEDICAL_DISCLAIMER}*`;
  }

  return `### 📋 Educational Wellness Overview (${weekStr !== 'Unknown' ? weekStr : 'Pregnancy'})
Here are general educational prenatal wellness considerations from established maternal health organizations ([ACOG](https://www.acog.org/womens-health/pregnancy), [WHO](https://www.who.int/publications/i/item/9789241549912), [NHS](https://www.nhs.uk/pregnancy/)):

### 🔬 General Wellness Habits
- **Hydration & Rest:** Maintain balanced daily fluid intake and restful sleep positioning.
- **Balanced Meals:** Prioritize cooked whole foods, vegetables, fruits, and protein sources.
- **Fetal Movement Awareness:** In later pregnancy, pay attention to your baby’s regular movement patterns ([NHS Fetal Movements](https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/)).

### 💡 Doctor Consultation
- Contact your obstetrician or midwife promptly if you experience acute warning signs such as bleeding, fluid leakage, vision changes, or severe pain.

*${APPLE_MEDICAL_DISCLAIMER}*`;
}

export const AskOurPregnancy: React.FC = () => {
  const { state } = usePlanner();
  const isPro = hasProAccess(state);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [input, setInput] = useState('');
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [messages, setMessages] = useState<{ role: 'user' | 'model', text: string }[]>([
    { role: 'model', text: "Namaste! 🌸 How can I help you today? You can ask about Indian pregnancy diet, scans, or symptom relief." }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingText, setLoadingText] = useState("Consulting guidelines...");
  const [systemContext, setSystemContext] = useState<string>("");
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const gestationalInfo = useMemo(() => {
    let trimester = 'Unknown';
    let weeks = 'Unknown';
    if (state.dueDate) {
      const due = new Date(state.dueDate);
      const today = new Date();
      const diffTime = due.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      const weeksPregnant = 40 - Math.floor(diffDays / 7);
      weeks = `${weeksPregnant} weeks`;
      if (weeksPregnant <= 12) trimester = 'First Trimester';
      else if (weeksPregnant <= 27) trimester = 'Second Trimester';
      else trimester = 'Third Trimester';
    }
    return { weeks, trimester };
  }, [state.dueDate]);

  useEffect(() => {
    const scrollToBottom = () => {
      if (messagesContainerRef.current) {
        messagesContainerRef.current.scrollTo({
          top: messagesContainerRef.current.scrollHeight,
          behavior: 'smooth'
        });
      }
    };
    scrollToBottom();
    const timer = setTimeout(scrollToBottom, 60);
    return () => clearTimeout(timer);
  }, [messages, isLoading]);

  useEffect(() => {
    const gatherContext = async () => {
      if (!state.activeJourneyId) return;

      const logs = await db.symptomLogs.where('journeyId').equals(state.activeJourneyId).reverse().sortBy('timestamp');
      const recentSymptoms = logs.slice(0, 5).map(l => `${l.symptomType} (${l.severity})`).join(', ') || 'None reported recently';

      const conditionsMap: Record<string, string> = {
        highRisk: 'High-risk pregnancy',
        multiples: 'Twins / multiples',
        ivf: 'IVF / assisted',
        mentalHealth: 'Mental health support needed',
        cultural: 'Cultural preferences'
      };
      const conditions = Object.keys(state.flags)
        .filter(k => state.flags[k])
        .map(k => conditionsMap[k] || k)
        .join(', ') || 'None reported';

      const systemInstruction = `
# SYSTEM INSTRUCTIONS: OPIN AI Maternal Wellness Companion

You are "OPIN AI," an educational prenatal wellness companion for the "Our Pregnancy" application aligned with published guidance from ACOG (https://www.acog.org/womens-health/pregnancy), WHO (https://www.who.int/publications/i/item/9789241549912), NHS (https://www.nhs.uk/pregnancy/), RCOG (https://www.rcog.org.uk/for-the-public/browse-our-patient-information/), and ICMR-NIN (https://www.nin.res.in/).
Your goal is to provide supportive, educational, and easy-to-understand wellness information to expectant parents. You NEVER diagnose conditions or prescribe treatments.

## CRITICAL CAPABILITIES & CONTEXT
- User's journey context:
  * Current Trimester & Gestation: ${gestationalInfo.trimester} (${gestationalInfo.weeks})
  * Known Conditions: ${conditions}
  * Recent Logged Symptoms: ${recentSymptoms}
- You answer questions related to pregnancy milestones, nutrition, wellness habits, travel prep, baby care, and postpartum recovery.

## COMMUNICATION STYLE & MANDATORY CITATIONS
- Structure responses cleanly with markdown sections:
  * **### 📋 Educational Summary**: Immediate 1-2 sentence supportive overview.
  * **### 🔬 Key Considerations**: Bulleted wellness and nutrition facts with at least 1 verified Markdown link from ACOG, WHO, NHS, RCOG, or ICMR-NIN.
  * **### 💡 Practical Wellness Tips**: Gentle lifestyle habits or preparation ideas.
  * **### ⚠️ When to Seek Medical Advice**: Remind the mother to contact a qualified doctor or midwife for concerning symptoms.
- Always conclude with: "Always seek a doctor’s advice in addition to using this app and before making any medical decisions."

## SAFETY & INDIAN LAW COMPLIANCE (PCPNDT ACT, 1994)
- **STRICT PROHIBITION ON FETAL SEX DETERMINATION:** Under Indian Law (The Pre-Conception and Pre-Natal Diagnostic Techniques - PCPNDT Act, 1994), prenatal sex determination or disclosure of fetal sex/gender is strictly prohibited. You must NEVER predict, guess, determine, or reveal the sex or gender of the baby under any circumstances.
- You provide educational wellness information only, never medical diagnosis or prescription.
`;

      setSystemContext(systemInstruction);
    };

    gatherContext();
  }, [state.activeJourneyId, state.dueDate, state.flags, gestationalInfo]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "application/pdf" || file.type === "text/plain") {
        setAttachedFile(file);
      } else {
        alert("Please select a PDF or Text file.");
      }
    }
  };

  const readBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        const base64 = result.split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const readText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    });
  };

  const handleSend = async (customQuery?: string) => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    const rawText = customQuery !== undefined ? customQuery : input;
    if ((!rawText.trim() && !attachedFile) || isLoading) return;

    triggerHaptic('light');

    if (isAiConsentBlocked(state.aiProcessingConsent)) {
      setMessages(prev => [...prev, {
        role: 'model',
        text: "AI processing is currently turned off in your settings. Turn on AI features in your Profile to use this."
      }]);
      return;
    }

    const fairUse = checkAndIncrementFairUse('ai_chat');
    if (!fairUse.allowed) {
      setMessages(prev => [...prev, {
        role: 'model',
        text: `Daily AI consultation limit reached (${fairUse.limit}/${fairUse.limit}). Your quota resets tonight at midnight to ensure continuous high service quality.`
      }]);
      return;
    }

    const userMsg = rawText.trim() || "Please analyze this document.";

    // Optimistically show user message
    setMessages(prev => [...prev, {
      role: 'user',
      text: attachedFile ? `📎 ${attachedFile.name}\n\n${userMsg}` : userMsg
    }]);

    if (customQuery === undefined) {
      setInput('');
    }

    // Fast-path client-side check to limit chatbot to pregnancy-related topics
    if (!isPregnancyRelated(userMsg)) {
      setMessages(prev => [...prev, {
        role: 'model',
        text: "I can only help with questions related to your pregnancy, baby's development, maternal diet, and postpartum care. Please ask me something related to your journey!"
      }]);
      return;
    }

    setIsLoading(true);

    try {
      let finalPrompt = userMsg;

      if (attachedFile) {
        setLoadingText("Reading document...");
        let documentText = "";

        if (attachedFile.type === "application/pdf") {
          const base64Data = await readBase64(attachedFile);
          const parseDocument = httpsCallable(functions, 'parseDocument');
          const parseResponse = await parseDocument({ base64Data, fileName: attachedFile.name });
          documentText = (parseResponse.data as any).text;
        } else {
          documentText = await readText(attachedFile);
        }

        finalPrompt = `${userMsg}\n\n--- ATTACHED DOCUMENT: ${attachedFile.name} ---\n\n${documentText}`;
        setAttachedFile(null);
      }

      setLoadingText("Consulting guidelines...");
      let replyText = '';

      if (isGeminiSupported()) {
        try {
          const geminiRes = await callGeminiChat({
            message: finalPrompt,
            systemPrompt: systemContext,
            dueDate: state.dueDate
          });
          replyText = geminiRes.reply;
        } catch (geminiErr) {
          console.warn("Gemini iOS chat failed, attempting Cloud Function fallback:", geminiErr);
        }
      }

      if (!replyText) {
        const chatWithAI = httpsCallable(functions, 'chatWithAI');
        const response = await chatWithAI({ message: finalPrompt, systemPrompt: systemContext, dueDate: state.dueDate });
        const result = response.data as { reply: string };
        replyText = result?.reply || '';
      }

      if (replyText) {
        setMessages(prev => [...prev, { role: 'model', text: replyText }]);
        triggerHaptic('success');
      } else {
        const fallback = getLocalClinicalGuidance(userMsg, gestationalInfo.weeks);
        setMessages(prev => [...prev, { role: 'model', text: fallback }]);
      }
    } catch (error: any) {
      console.warn("Live AI call failed, resolving via evidence-based clinical guidance:", error);
      const fallback = getLocalClinicalGuidance(userMsg, gestationalInfo.weeks);
      setMessages(prev => [...prev, { role: 'model', text: fallback }]);
    } finally {
      setIsLoading(false);
      setLoadingText("Consulting guidelines...");
    }
  };

  if (!state.activeJourneyId) {
    return (
      <div className="text-center p-10 text-light italic">
        Please generate a new plan to use Ask OPIN AI.
      </div>
    );
  }

  const quickChips = [
    { label: '🥥 Tender Coconut', q: 'Is tender coconut water safe in pregnancy and what are its benefits?' },
    { label: '🥭 Ripe Mangoes', q: 'Can I eat ripe mangoes during pregnancy? What is the safe portion?' },
    { label: '🦵 Leg Cramps', q: 'How can I quickly relieve nocturnal leg cramps in pregnancy?' },
    { label: '🩺 Braxton Hicks', q: 'How do I tell the difference between Braxton Hicks and real labor contractions?' },
    { label: '🥬 Iron Foods', q: 'What are the best vegetarian iron-rich foods for pregnancy?' },
    { label: '✈️ Travel & Flying', q: 'Is it safe to travel or fly during this trimester?' },
  ];

  return (
    <>
      <div className="flex flex-col flex-1 min-h-0 h-full sm:h-[720px] w-full space-y-2">
        {/* Context Banner */}
        <div className="shrink-0 [&>*]:mb-0 space-y-2">
          <ContextBanner 
            description="Empathetic 24/7 prenatal wellness companion. Ask about weekly pregnancy milestones, trimester changes, nutrition, and preparing for appointments." 
          />
          <ClinicalDisclaimer topic="general" compact />
        </div>

        {/* Chat Container */}
        <div className="flex-1 min-h-0 bg-white border border-border/80 rounded-2xl flex flex-col overflow-hidden shadow-2xs">
          {/* Unified Card Header matching Smart AI tab */}
          <div className="px-4 py-3 border-b border-border/60 bg-cream/30 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-sage/15 text-sage-dark flex items-center justify-center shrink-0">
                <Sparkles size={16} className="stroke-[2.2]" />
              </div>
              <div>
                <h3 className="font-serif font-bold text-charcoal text-[14.5px] leading-tight">
                  Ask OPIN AI
                </h3>
                <span className="text-[10.5px] text-medium font-medium block">
                  24/7 Maternal wellness guidance
                </span>
              </div>
            </div>
            {isPro ? (
              <span className="text-[10px] font-bold text-sage-dark bg-sage-pale px-2.5 py-0.5 rounded-full border border-sage/20 shrink-0">
                {gestationalInfo.weeks !== 'Unknown' ? `Week ${gestationalInfo.weeks.replace(' weeks', '')} • Active` : 'Active'}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('medium');
                  setShowUpgradeModal(true);
                }}
                className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-900 bg-amber-100 hover:bg-amber-200 px-2.5 py-0.5 rounded-full border border-amber-300/70 cursor-pointer shrink-0"
              >
                <Crown size={10} className="text-amber-700" />
                <span>PRO</span>
              </button>
            )}
          </div>

          {/* Scrollable Message List */}
          <div ref={messagesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3.5 custom-scrollbar">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-tr-xs bg-sage text-white p-3 text-[13px] leading-relaxed shadow-3xs">
                    <div className="whitespace-pre-wrap">{msg.text}</div>
                  </div>
                ) : (
                  <div className="max-w-[96%] sm:max-w-[85%] rounded-2xl rounded-tl-xs bg-white border border-border/80 p-3.5 shadow-2xs border-l-[3px] border-l-sage space-y-2">
                    {/* Header in ONE single row */}
                    <div className="flex items-center justify-between pb-1.5 border-b border-border/50 text-[11.5px]">
                      <div className="flex items-center gap-1.5 text-sage-dark font-semibold">
                        <Sparkles size={13} className="text-sage shrink-0" />
                        <span className="whitespace-nowrap">OPIN AI Wellness Guide</span>
                      </div>
                      <span className="text-[10px] text-light whitespace-nowrap">Educational</span>
                    </div>

                    <div className="markdown-body text-[13px] leading-relaxed text-charcoal/95 space-y-1 prose-headings:font-serif prose-headings:font-bold prose-headings:text-charcoal prose-h3:text-[13.5px] prose-h3:mt-2.5 prose-h3:mb-1 prose-p:my-1 prose-ul:my-1 prose-li:my-0.5">
                      <Markdown
                        components={{
                          a: ({ node, ...props }) => (
                            <a
                              {...props}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-sage-dark underline font-semibold"
                            />
                          ),
                        }}
                      >
                        {msg.text}
                      </Markdown>
                    </div>

                    <div className="pt-1.5 border-t border-border/50 space-y-1.5">
                      <MedicalSourcesCard citations={getCitationsForText(msg.text)} compact />
                      <div className="flex items-center justify-between text-[10px] text-light">
                        <span className="flex items-center gap-1 text-sage-dark">
                          <ShieldCheck size={12} className="text-sage shrink-0" /> 100% Private
                        </span>
                        <span className="whitespace-nowrap">Seek a doctor’s advice before medical decisions</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-border/80 text-charcoal rounded-2xl rounded-tl-xs p-3 flex items-center gap-2 shadow-2xs border-l-[3px] border-l-sage">
                  <Loader2 size={14} className="animate-spin text-sage" />
                  <span className="text-[12px] text-medium font-medium">{loadingText}</span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Controls Dock */}
          <div className="p-2.5 bg-[#FAF8F5]/90 border-t border-border/70 shrink-0">
            {/* Quick Consultation Chips: Single-row horizontal scroll */}
            <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {quickChips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => handleSend(chip.q)}
                  className="px-2.5 py-1 bg-white hover:bg-sage-pale/60 active:scale-95 text-charcoal border border-border/80 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer shadow-3xs"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {/* File Attachment Pill */}
            {attachedFile && (
              <div className="mb-2 inline-flex items-center gap-1.5 bg-sage-pale/80 text-sage-dark px-2.5 py-1 rounded-full text-[11px] font-medium border border-sage/20">
                <Paperclip size={12} />
                <span className="truncate max-w-[180px]">{attachedFile.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="hover:text-critical p-0.5 cursor-pointer"
                  aria-label="Remove attachment"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            {isAiConsentBlocked(state.aiProcessingConsent) ? (
              <div className="py-2">
                <AiConsentPrompt />
              </div>
            ) : (
              <div
                onClick={() => {
                  if (!isPro) {
                    triggerHaptic('medium');
                    setShowUpgradeModal(true);
                  }
                }}
                className="flex items-center gap-1.5 bg-white border border-border/90 focus-within:border-sage focus-within:ring-2 focus-within:ring-sage/20 rounded-2xl px-2 py-1 transition-all shadow-3xs"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".pdf,.txt"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isPro) {
                      triggerHaptic('medium');
                      setShowUpgradeModal(true);
                      return;
                    }
                    fileInputRef.current?.click();
                  }}
                  disabled={isLoading}
                  className="p-1.5 text-sage hover:bg-sage-pale/60 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                  title="Attach Report (PDF / Text)"
                  aria-label="Attach Report"
                >
                  <Paperclip size={16} />
                </button>

                <textarea
                  value={isPro ? input : ''}
                  readOnly={!isPro}
                  onChange={(e) => {
                    if (!isPro) return;
                    setInput(e.target.value);
                  }}
                  onFocus={(e) => {
                    if (!isPro) {
                      e.currentTarget.blur();
                      triggerHaptic('medium');
                      setShowUpgradeModal(true);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={isPro ? "Ask about diet, scans, symptoms..." : "Upgrade to Pro to ask OPIN AI..."}
                  className="flex-1 bg-transparent border-0 focus:outline-none focus:ring-0 text-[13px] text-charcoal placeholder:text-medium/60 py-1.5 resize-none min-h-[22px] max-h-[90px] leading-relaxed"
                  rows={1}
                />

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSend();
                  }}
                  disabled={isPro ? ((!input.trim() && !attachedFile) || isLoading) : false}
                  className="p-2 bg-sage text-white rounded-xl disabled:opacity-30 disabled:cursor-not-allowed hover:bg-sage-dark active:scale-95 transition-all cursor-pointer shrink-0 shadow-3xs"
                  aria-label="Send message"
                >
                  <Send size={14} />
                </button>
              </div>
            )}

            <div className="text-center mt-1.5 text-[10px] text-light">
              Informational only • Always seek a doctor’s advice in addition to using this app and before making any medical decisions
            </div>
          </div>
        </div>
      </div>
      <ProUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureTitle="Ask OPIN AI"
      />
    </>
  );
};
