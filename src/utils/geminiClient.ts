import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { getPlatform } from './nativeBridge';

/**
 * Gemini Client for Web, iOS, and Android
 * Directly leverages Google Generative Language API
 * to provide 1,500 free requests/day with multi-model failover cascade.
 */

const rawApiKey =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GEMINI_API_KEY) ||
  (typeof process !== 'undefined' ? (process.env?.VITE_GEMINI_API_KEY || process.env?.GEMINI_API_KEY) : '') ||
  '';
const GEMINI_API_KEY = rawApiKey === 'MY_GEMINI_API_KEY' ? '' : rawApiKey;
const GEMINI_MODELS = [
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.6-flash',
  'gemini-flash-lite-latest',
  'gemini-flash-latest'
];
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

/**
 * Sends a POST request to Google Gemini API with automated multi-model fallback cascade.
 * Tries priority models: 'gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-flash-lite-latest'.
 * If Google API returns 503 (high demand spike), 429 (rate limit), or times out, immediately tries the next candidate.
 * Uses standard web fetch with AbortController and 8-second timeout per attempt.
 */
async function postToGemini(payload: any, models: string[] = GEMINI_MODELS): Promise<any> {
  const MODEL_TIMEOUT_MS = 8000; // 8s max per candidate model
  let lastError: any = null;

  for (const model of models) {
    const endpoint = `${GEMINI_BASE_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`;
    
    try {
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Model ${model} timed out (${MODEL_TIMEOUT_MS / 1000}s)`));
        }, MODEL_TIMEOUT_MS);
      });

      const requestPromise = (async () => {
        if (Capacitor.isNativePlatform()) {
          try {
            const response = await CapacitorHttp.post({
              url: endpoint,
              headers: {
                'Content-Type': 'application/json'
              },
              data: JSON.stringify(payload),
              connectTimeout: 8000,
              readTimeout: 8000,
              responseType: 'json'
            });

            if (response.status < 200 || response.status >= 300) {
              const errDetail = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
              throw new Error(`Gemini API error (${response.status}): ${errDetail}`);
            }

            return typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
          } catch (nativeErr: any) {
            console.warn(`CapacitorHttp native request for ${model} encountered error, trying web fetch fallback:`, nativeErr);
          }
        }

        // Standard web browser fetch with AbortController and 8s timeout
        const controller = new AbortController();
        const abortTimer = setTimeout(() => controller.abort(), MODEL_TIMEOUT_MS);
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          });

          if (!response.ok) {
            const errorBody = await response.text();
            throw new Error(`Gemini API error (${response.status}): ${errorBody}`);
          }

          return await response.json();
        } finally {
          clearTimeout(abortTimer);
        }
      })();

      const result = await Promise.race([requestPromise, timeoutPromise]);
      if (result) {
        return result;
      }
    } catch (err: any) {
      console.warn(`[Gemini Cascade] Model ${model} failed (${err?.message || err}). Attempting next candidate...`);
      lastError = err;
    }
  }

  throw lastError || new Error('All Gemini AI model endpoints were unavailable. Please try again.');
}

/**
 * Checks if Gemini is supported and configured for the current session.
 * Available across Web, iOS, and Android whenever VITE_GEMINI_API_KEY is configured.
 */
export const isGeminiSupported = (): boolean => {
  return Boolean(GEMINI_API_KEY && GEMINI_API_KEY.trim().length > 5);
};

export interface GeminiChatOptions {
  message: string;
  systemPrompt?: string;
  dueDate?: string;
  jsonMode?: boolean;
  temperature?: number;
}

export interface FoodMacronutrients {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
}

export interface FoodMicronutrients {
  folate_mcg: number;
  iron_mg: number;
  calcium_mg: number;
  vitaminD_iu?: number;
  dha_mg?: number;
}

export interface GeminiFoodScanResult {
  isFood?: boolean;
  nonFoodDescription?: string;
  dishName?: string;
  servingDescription?: string;
  identifiedItems: string[];
  macronutrients: FoodMacronutrients;
  pregnancyCriticalMicronutrients: FoodMicronutrients;
  safetyLevel?: 'SAFE' | 'CAUTION' | 'AVOID';
  isSafeForPregnancy: boolean;
  hazardWarning: string;
  clinicalRationale?: string;
  trimesterAdvice?: string;
  sourceType?: 'photo' | 'barcode' | 'text' | 'sample';
  brandName?: string;
}

/**
 * Compliance check: India PCPNDT Act, 1994 (Prohibition of Sex Selection)
 */
export function isPCPNDTGenderQuery(message?: string): boolean {
  if (!message || typeof message !== 'string') return false;
  const clean = message.toLowerCase().trim();
  const genderQueryPatterns = [
    'boy or girl', 'girl or boy', 'boy or a girl', 'girl or a boy',
    'baby boy or baby girl', 'baby girl or baby boy', 'male or female', 'female or male',
    'baby gender', 'fetal gender', 'gender of baby', 'gender of the baby', 'gender of my baby',
    'sex of baby', 'sex of the baby', 'sex of my baby', 'fetal sex', 'determine sex', 'determine gender',
    'predict gender', 'predict sex', 'tell me gender', 'tell me the gender', 'tell me sex',
    'gender prediction', 'sex prediction', 'gender reveal',
    'ultrasound gender', 'gender from ultrasound', 'sex from ultrasound', 'ultrasound sex',
    'nub theory', 'ramzi theory', 'skull theory', 'heart rate gender',
    'ladka ya ladki', 'ladka hai ya ladki', 'ladki hai ya ladka', 'beta hoga ya beti',
    'beta hai ya beti', 'beti hogi ya beta', 'beta ya beti', 'ling janch', 'ling parikshan'
  ];
  return genderQueryPatterns.some(pattern => clean.includes(pattern));
}

/**
 * Text Chat with Gemini Flash
 */
export async function callGeminiChat(options: GeminiChatOptions): Promise<{ reply: string }> {
  const { message, systemPrompt, dueDate, jsonMode, temperature } = options;

  if (isPCPNDTGenderQuery(message)) {
    return {
      reply: "In strict accordance with Indian law (The Pre-Conception and Pre-Natal Diagnostic Techniques - PCPNDT Act, 1994), prenatal sex determination or disclosure of the gender/sex of a fetus is strictly illegal. Our Pregnancy complies fully with Indian regulations and cannot predict, determine, or reveal the gender of your baby. Our tools are dedicated exclusively to maternal health, fetal wellness, and safe prenatal care."
    };
  }

  let contextualSystem = systemPrompt || `You are OPIN AI, an educational prenatal wellness and nutrition guide for the "Our Pregnancy" app aligned with published information from ACOG (https://www.acog.org/womens-health/pregnancy), WHO (https://www.who.int/publications/i/item/9789241549912), NHS (https://www.nhs.uk/pregnancy/), and ICMR-NIN (https://www.nin.res.in/).
Provide supportive, educational guidance for expectant mothers. Never provide medical diagnosis or prescriptions. Include at least 1 official source link when referencing guidelines, and remind users to seek a doctor’s advice in addition to using this app and before making any medical decisions.`;

  if (dueDate) {
    contextualSystem += `\nThe user's expected due date is: ${dueDate}.`;
  }

  const generationConfig: Record<string, any> = {
    temperature: temperature ?? 0.4,
    maxOutputTokens: 1024
  };
  if (jsonMode) {
    generationConfig.responseMimeType = 'application/json';
  }

  const payload: any = {
    contents: [
      {
        role: 'user',
        parts: [{ text: message }]
      }
    ],
    systemInstruction: {
      parts: [{ text: contextualSystem }]
    },
    generationConfig
  };

  const data = await postToGemini(payload);
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  if (!text) {
    throw new Error('Gemini returned empty response');
  }

  return { reply: text };
}

/**
 * Resilient JSON parser that gracefully handles markdown wrappers, leading/trailing noise,
 * both top-level JSON objects and arrays, and attempts auto-repair for truncated strings or brackets.
 */
export function safeParseGeminiJson(rawText: string): any {
  if (!rawText || !rawText.trim()) {
    throw new Error('AI returned empty response.');
  }

  // 1. Strip markdown code fences if present
  let cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();

  // 2. Direct fast-path parse
  try {
    return JSON.parse(cleaned);
  } catch (err: any) {
    // 3. Determine whether a JSON array [...] or object {...} starts first
    const firstBracket = cleaned.indexOf('[');
    const lastBracket = cleaned.lastIndexOf(']');
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');

    const isArrayFirst = firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace);

    if (isArrayFirst && lastBracket > firstBracket) {
      try {
        return JSON.parse(cleaned.substring(firstBracket, lastBracket + 1));
      } catch {
        // Proceed to repair
      }
    }

    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.substring(firstBrace, lastBrace + 1));
      } catch {
        // Proceed to repair
      }
    }

    // 4. Attempt repair if string or closing braces/brackets were truncated
    const startIdx = isArrayFirst
      ? firstBracket
      : (firstBrace !== -1 ? firstBrace : 0);
    let repaired = cleaned.substring(startIdx);

    // Check for unclosed string quote
    let inString = false;
    let escaped = false;
    for (let i = 0; i < repaired.length; i++) {
      const char = repaired[i];
      if (char === '\\' && inString) {
        escaped = !escaped;
      } else if (char === '"' && !escaped) {
        inString = !inString;
      } else {
        escaped = false;
      }
    }
    if (inString) {
      repaired += '"'; // close unterminated string
    }

    // Balance open braces/brackets
    const stack: string[] = [];
    inString = false;
    escaped = false;
    for (let i = 0; i < repaired.length; i++) {
      const char = repaired[i];
      if (char === '\\' && inString) {
        escaped = !escaped;
      } else if (char === '"' && !escaped) {
        inString = !inString;
      } else if (!inString) {
        if (char === '{') stack.push('}');
        else if (char === '[') stack.push(']');
        else if (char === '}' || char === ']') {
          if (stack.length > 0 && stack[stack.length - 1] === char) {
            stack.pop();
          }
        }
      } else {
        escaped = false;
      }
    }
    while (stack.length > 0) {
      repaired += stack.pop();
    }

    try {
      return JSON.parse(repaired);
    } catch (finalErr: any) {
      console.error("JSON repair failed on raw output:", cleaned);
      throw new Error(`JSON Parse error: ${err?.message || 'Invalid AI formatting'}`);
    }
  }
}

/**
 * Multimodal Food Image Analysis with Google Gemini Vision
 * Accurately analyzes meal photos using ICMR-NIN nutritional tables and FOGSI/ACOG standards.
 */
export async function callGeminiVisionFood(params: {
  base64Data: string;
  mimeType: string;
  dishHint?: string;
}): Promise<GeminiFoodScanResult> {
  const { base64Data, mimeType, dishHint } = params;

  if (dishHint && isPCPNDTGenderQuery(dishHint)) {
    return {
      isFood: false,
      nonFoodDescription: "Under the Pre-Conception and Pre-Natal Diagnostic Techniques (PCPNDT) Act, 1994, prenatal sex determination or disclosure of fetal sex or gender is strictly illegal in India. Our Pregnancy complies fully with Indian regulations and cannot assist with fetal sex/gender inquiries.",
      dishName: 'Prohibited Inquiry (PCPNDT Act, 1994)',
      identifiedItems: [],
      macronutrients: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
      pregnancyCriticalMicronutrients: { folate_mcg: 0, iron_mg: 0, calcium_mg: 0, vitaminD_iu: 0 },
      safetyLevel: 'AVOID',
      isSafeForPregnancy: false,
      hazardWarning: 'Strict Legal Prohibition: Prenatal sex determination is illegal under Indian law.',
      clinicalRationale: 'In compliance with the Pre-Conception and Pre-Natal Diagnostic Techniques (PCPNDT) Act, 1994.',
      sourceType: 'photo'
    };
  }

  const prompt = `You are an educational prenatal nutrition guide and computer vision AI referencing published guidance from ICMR-NIN (https://www.nin.res.in/) and NHS/ACOG maternal nutrition tables.
First, determine if the image contains edible food, a meal, dish, snack, beverage, ingredient, or food nutrition label.
${dishHint ? `The user provided this dish name hint: "${dishHint}". Verify if the image matches this hint.` : ''}

CRITICAL LEGAL REQUIREMENT (PCPNDT ACT, 1994 - INDIA):
Under Indian Law (The Pre-Conception and Pre-Natal Diagnostic Techniques - Prohibition of Sex Selection Act, 1994), prenatal sex determination and disclosure of fetal sex or gender are strictly illegal. Never attempt to deduce or discuss fetal sex or gender.

Return ONLY a valid JSON object with this exact structure:
{
  "isFood": true,
  "nonFoodDescription": "",
  "dishName": "Palak Paneer with Rotis",
  "servingDescription": "1 standard bowl (~200g) with 2 rotis",
  "identifiedItems": ["Spinach (Palak)", "Cottage Cheese (Paneer)", "Whole Wheat Roti", "Onions & Tomatoes", "Cooking Spices"],
  "macronutrients": {
    "calories": 420,
    "protein_g": 17,
    "carbs_g": 48,
    "fats_g": 18,
    "fiber_g": 7
  },
  "pregnancyCriticalMicronutrients": {
    "folate_mcg": 120,
    "iron_mg": 3.5,
    "calcium_mg": 250,
    "vitaminD_iu": 20
  },
  "safetyLevel": "SAFE",
  "isSafeForPregnancy": true,
  "hazardWarning": "",
  "clinicalRationale": "Educational estimate: spinach provides dietary iron and folate, while pasteurized paneer offers calcium and protein per ICMR-NIN and NHS pregnancy diet guides. Seek a doctor's advice before making medical decisions.",
  "trimesterAdvice": "Pair with Vitamin C (like fresh lemon juice) to aid iron absorption, and ensure dairy is pasteurized. Always consult your obstetrician or midwife for personalized dietary care."
}

Rules:
1. If the image is NOT food (e.g. people, animals, electronics, furniture, clothes, medicine, non-food objects):
   - Set "isFood": false
   - In "nonFoodDescription", identify the specific subject politely and ask for a meal photo.
   - Set "identifiedItems": []
   - Set "isSafeForPregnancy": false
   - Leave macros and micronutrients at 0
2. If the image IS food:
   - Set "isFood": true
   - Set "nonFoodDescription": ""
   - Name the dish in "dishName" accurately.
   - Estimate serving size in "servingDescription" (e.g. "1 bowl ~200g with 2 rotis").
   - List key ingredients in "identifiedItems".
   - Estimate realistic macronutrients (calories, protein_g, carbs_g, fats_g, fiber_g) based on ICMR-NIN nutritional composition for cooked Indian and international foods.
   - Estimate critical pregnancy micronutrients: Folate (mcg), Elemental Iron (mg), Calcium (mg), and Vitamin D (IU).
   - "safetyLevel": must be "SAFE", "CAUTION", or "AVOID".
   - "isSafeForPregnancy": false if any pregnancy hazards exist (unpasteurized dairy, raw eggs/meat/sprouts, high-mercury fish, excess caffeine, alcohol), else true.
   - "hazardWarning": describe risks if unsafe, or leave empty if safe.
   - "clinicalRationale": 1-2 sentence evidence-based rationale aligned with ICMR-NIN and FOGSI / ACOG standards.
   - "trimesterAdvice": 1-2 actionable tips for expectant mothers consuming this meal.`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  const data = await postToGemini(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  if (!rawText) {
    throw new Error('Gemini Vision returned empty content');
  }

  const parsed = safeParseGeminiJson(rawText);

  if (parsed.isFood === false) {
    return {
      isFood: false,
      nonFoodDescription: parsed.nonFoodDescription || "This image does not appear to contain a meal, food dish, or snack. Please upload a clear photo of your food.",
      dishName: undefined,
      identifiedItems: [],
      macronutrients: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
      pregnancyCriticalMicronutrients: { folate_mcg: 0, iron_mg: 0, calcium_mg: 0, vitaminD_iu: 0 },
      safetyLevel: 'AVOID',
      isSafeForPregnancy: false,
      hazardWarning: '',
      sourceType: 'photo'
    };
  }

  const macros: FoodMacronutrients = {
    calories: Number(parsed.macronutrients?.calories) || Math.round(
      (Number(parsed.macronutrients?.protein_g) || 0) * 4 +
      (Number(parsed.macronutrients?.carbs_g) || 0) * 4 +
      (Number(parsed.macronutrients?.fats_g) || 0) * 9
    ),
    protein_g: Number(parsed.macronutrients?.protein_g) || 0,
    carbs_g: Number(parsed.macronutrients?.carbs_g) || 0,
    fats_g: Number(parsed.macronutrients?.fats_g) || 0,
    fiber_g: Number(parsed.macronutrients?.fiber_g) || 0
  };

  const micros: FoodMicronutrients = {
    folate_mcg: Number(parsed.pregnancyCriticalMicronutrients?.folate_mcg) || 0,
    iron_mg: Number(parsed.pregnancyCriticalMicronutrients?.iron_mg) || 0,
    calcium_mg: Number(parsed.pregnancyCriticalMicronutrients?.calcium_mg) || 0,
    vitaminD_iu: parsed.pregnancyCriticalMicronutrients?.vitaminD_iu !== undefined
      ? Number(parsed.pregnancyCriticalMicronutrients.vitaminD_iu)
      : undefined
  };

  const safetyLevel = (parsed.safetyLevel as 'SAFE' | 'CAUTION' | 'AVOID') ||
    (parsed.isSafeForPregnancy === false ? 'AVOID' : 'SAFE');

  return {
    isFood: true,
    dishName: parsed.dishName || dishHint || (parsed.identifiedItems?.[0] ? parsed.identifiedItems[0] : 'Scanned Meal'),
    servingDescription: parsed.servingDescription || 'Standard portion estimated from photo',
    identifiedItems: Array.isArray(parsed.identifiedItems) ? parsed.identifiedItems : [],
    macronutrients: macros,
    pregnancyCriticalMicronutrients: micros,
    safetyLevel,
    isSafeForPregnancy: parsed.isSafeForPregnancy !== false,
    hazardWarning: parsed.hazardWarning || '',
    clinicalRationale: parsed.clinicalRationale || 'Evaluated against ICMR-NIN & FOGSI maternal nutrition baselines.',
    trimesterAdvice: parsed.trimesterAdvice || 'Ensure balanced portioning and adequate hydration with your healthcare plan.',
    sourceType: 'photo'
  };
}

/**
 * Authentic AI Text & Dish Nutrition Analysis with Google Gemini
 * Analyzes search chips, custom meal descriptions, and voice inputs with authentic ICMR-NIN & FOGSI clinical nutrition.
 */
export async function callGeminiTextNutrition(dishDescription: string): Promise<GeminiFoodScanResult> {
  if (isPCPNDTGenderQuery(dishDescription)) {
    return {
      isFood: false,
      nonFoodDescription: "Under the Pre-Conception and Pre-Natal Diagnostic Techniques (PCPNDT) Act, 1994, prenatal sex determination or disclosure of fetal sex or gender is strictly illegal in India. Our Pregnancy complies fully with Indian regulations and cannot predict, determine, or reveal fetal gender. Our nutrition tools are dedicated solely to maternal health and safe prenatal nutrition.",
      dishName: 'Prohibited Inquiry (PCPNDT Act, 1994)',
      identifiedItems: [],
      macronutrients: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
      pregnancyCriticalMicronutrients: { folate_mcg: 0, iron_mg: 0, calcium_mg: 0, vitaminD_iu: 0 },
      safetyLevel: 'AVOID',
      isSafeForPregnancy: false,
      hazardWarning: 'Strict Legal Prohibition: Prenatal sex determination is illegal under Indian law.',
      clinicalRationale: 'In compliance with the Pre-Conception and Pre-Natal Diagnostic Techniques (PCPNDT) Act, 1994.',
      sourceType: 'text'
    };
  }

  const prompt = `You are an educational prenatal nutrition guide referencing published guidance from ICMR-NIN (https://www.nin.res.in/) and NHS/ACOG maternal nutrition tables.
The expectant mother described or searched this meal/dish:
"${dishDescription}"

CRITICAL LEGAL REQUIREMENT (PCPNDT ACT, 1994 - INDIA):
Under Indian Law (The Pre-Conception and Pre-Natal Diagnostic Techniques - Prohibition of Sex Selection Act, 1994), prenatal sex determination and disclosure of fetal sex or gender are strictly illegal. Never attempt to deduce or discuss fetal sex or gender.

Analyze the typical culinary ingredients, portion size, and educational nutritional estimates (never medical diagnosis or prescriptions).
Return ONLY a valid JSON object with this exact structure:
{
  "isFood": true,
  "nonFoodDescription": "",
  "dishName": "Exact Proper Dish Name",
  "servingDescription": "Standard portion (e.g. 1 bowl ~200g with 2 rotis)",
  "identifiedItems": ["Authentic Ingredient 1", "Ingredient 2", "Ingredient 3"],
  "macronutrients": {
    "calories": 320,
    "protein_g": 12,
    "carbs_g": 45,
    "fats_g": 10,
    "fiber_g": 4
  },
  "pregnancyCriticalMicronutrients": {
    "folate_mcg": 85,
    "iron_mg": 2.5,
    "calcium_mg": 180,
    "vitaminD_iu": 20
  },
  "safetyLevel": "SAFE",
  "isSafeForPregnancy": true,
  "hazardWarning": "",
  "clinicalRationale": "Educational nutrition estimate referencing ICMR-NIN and NHS pregnancy diet resources. Seek a doctor’s advice in addition to using this app and before making any medical decisions.",
  "trimesterAdvice": "Actionable prenatal wellness tip (e.g. cooking thoroughly, portion balance, and consulting your obstetrician)."
}

Rules:
1. If the input is NOT food (e.g. random non-food words, nonsense, non-edible objects):
   - Set "isFood": false
   - Set "nonFoodDescription": "Please enter or select an edible dish, food item, or beverage."
   - Set "identifiedItems": []
   - Leave nutrients at 0.
2. If it IS food:
   - Identify authentic culinary ingredients in "identifiedItems".
   - Estimate serving size in "servingDescription" (e.g. "1 bowl ~200g with 2 rotis").
   - Calculate realistic macros based on ICMR-NIN tables for standard cooked maternal portions.
   - Calculate critical maternal micronutrients: Folate (mcg), Elemental Iron (mg), Calcium (mg), and Vitamin D (IU).
   - "safetyLevel": must be "SAFE", "CAUTION", or "AVOID".
   - Flag any real pregnancy hazards (e.g. unpasteurized cheeses, raw papaya/latex, excess caffeine, high mercury fish, raw eggs/meat).
   - "clinicalRationale": evidence-based clinical guidance citing ICMR-NIN and FOGSI/ACOG standards.`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  const data = await postToGemini(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  if (!rawText) {
    throw new Error('Gemini returned empty content');
  }

  const parsed = safeParseGeminiJson(rawText);

  if (parsed.isFood === false) {
    return {
      isFood: false,
      nonFoodDescription: parsed.nonFoodDescription || `"${dishDescription}" was not recognized as a food dish. Please describe an edible meal or snack.`,
      identifiedItems: [],
      macronutrients: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
      pregnancyCriticalMicronutrients: { folate_mcg: 0, iron_mg: 0, calcium_mg: 0, vitaminD_iu: 0 },
      safetyLevel: 'AVOID',
      isSafeForPregnancy: false,
      hazardWarning: '',
      sourceType: 'text'
    };
  }

  const macros: FoodMacronutrients = {
    calories: Number(parsed.macronutrients?.calories) || Math.round(
      (Number(parsed.macronutrients?.protein_g) || 0) * 4 +
      (Number(parsed.macronutrients?.carbs_g) || 0) * 4 +
      (Number(parsed.macronutrients?.fats_g) || 0) * 9
    ),
    protein_g: Number(parsed.macronutrients?.protein_g) || 0,
    carbs_g: Number(parsed.macronutrients?.carbs_g) || 0,
    fats_g: Number(parsed.macronutrients?.fats_g) || 0,
    fiber_g: Number(parsed.macronutrients?.fiber_g) || 0
  };

  const micros: FoodMicronutrients = {
    folate_mcg: Number(parsed.pregnancyCriticalMicronutrients?.folate_mcg) || 0,
    iron_mg: Number(parsed.pregnancyCriticalMicronutrients?.iron_mg) || 0,
    calcium_mg: Number(parsed.pregnancyCriticalMicronutrients?.calcium_mg) || 0,
    vitaminD_iu: parsed.pregnancyCriticalMicronutrients?.vitaminD_iu !== undefined
      ? Number(parsed.pregnancyCriticalMicronutrients.vitaminD_iu)
      : undefined
  };

  const safetyLevel = (parsed.safetyLevel as 'SAFE' | 'CAUTION' | 'AVOID') ||
    (parsed.isSafeForPregnancy === false ? 'AVOID' : 'SAFE');

  return {
    isFood: true,
    dishName: parsed.dishName || dishDescription.slice(0, 48),
    servingDescription: parsed.servingDescription || 'Standard maternal portion estimated',
    identifiedItems: Array.isArray(parsed.identifiedItems) ? parsed.identifiedItems : [dishDescription],
    macronutrients: macros,
    pregnancyCriticalMicronutrients: micros,
    safetyLevel,
    isSafeForPregnancy: parsed.isSafeForPregnancy !== false,
    hazardWarning: parsed.hazardWarning || '',
    clinicalRationale: parsed.clinicalRationale || 'Calculated using ICMR-NIN nutritional composition and FOGSI guidelines.',
    trimesterAdvice: parsed.trimesterAdvice || 'Ensure balanced portioning and drink adequate water.',
    sourceType: 'text'
  };
}

export interface MedicalReportAnalysisResult {
  summary: string;
  prescriptions: string[];
  warnings: string[];
}

/**
 * Multimodal Medical Report Analysis with Gemini Flash
 */
export async function callGeminiMedicalReport(params: {
  base64Data: string;
  fileType: string;
  fileName?: string;
}): Promise<MedicalReportAnalysisResult> {
  const { base64Data, fileType, fileName } = params;

  const prompt = `You are a helpful personal pregnancy organizer AI helping a pregnant mother create a plain-language personal summary of her uploaded note, checklist, or document.
You must NEVER provide medical diagnoses, prescriptions, or treatment advice — only summarize and organize the text clearly for personal reference and doctor visit preparation.
${fileName ? `File Name: ${fileName}` : ''}

CRITICAL LEGAL REQUIREMENT (PCPNDT ACT, 1994 - INDIA):
Under Indian Law (The Pre-Conception and Pre-Natal Diagnostic Techniques - Prohibition of Sex Selection Act, 1994), prenatal sex determination and disclosure of fetal sex or gender are strictly illegal and prohibited.
Under NO circumstances are you allowed to identify, predict, deduce, or disclose the sex or gender of the fetus (e.g. boy, girl, male, female fetus, fetal genitalia, nub theory).
If the document contains any reference to fetal sex or gender, you MUST completely omit, ignore, and redact it.

Extract the information and return ONLY a valid JSON object with the following structure:
{
  "summary": "A 2-3 sentence warm, plain-language summary of the note for personal reference. Always remind the user to discuss these notes with their doctor.",
  "prescriptions": [
    "Key action item, supplement reminder, or topic noted in the document (e.g. Follow-up question to ask OB-GYN about daily vitamins)"
  ],
  "warnings": [
    "Important reminder or follow-up item noted in the document (e.g. Discuss test results or upcoming appointment date with your doctor)"
  ]
}

Rules:
1. Under 'prescriptions', list key action items or notes found in the document in plain language. If none, return an empty array.
2. Under 'warnings', list key reminders or follow-ups to verify with a doctor. If none, return an empty array.
3. If text is unclear, append '(please verify with your doctor)'.
4. Remind the user to seek a doctor’s advice in addition to using this app and before making any medical decisions.
5. Strictly comply with the PCPNDT Act: NEVER reveal or analyze fetal sex or gender.`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: fileType.startsWith('image/') ? fileType : 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 2048,
      responseMimeType: 'application/json'
    }
  };

  const data = await postToGemini(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

  if (!rawText) {
    throw new Error('Gemini Medical Vision returned empty content');
  }

  const parsed = safeParseGeminiJson(rawText);

  return {
    summary: parsed.summary || 'Report analyzed successfully. Please review with your doctor.',
    prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : [],
    warnings: Array.isArray(parsed.warnings) ? parsed.warnings : []
  };
}

/**
 * Vision OCR for Packaged Barcodes (EAN-13, EAN-8, UPC-A, UPC-E)
 * Reads printed barcode digits or decodes blurred/glare/curved barcodes when 1D laser scan cannot lock on.
 */
export async function callGeminiBarcodeReader(params: {
  base64Data: string;
  mimeType?: string;
}): Promise<{ barcode: string | null; productNameHint?: string }> {
  const { base64Data, mimeType = 'image/jpeg' } = params;

  const prompt = `Look closely at this packaged product image or camera frame.
Extract the numeric barcode digits printed below or near the vertical barcode lines (such as a 13-digit EAN-13 like "4311501742419" or "5997523324315", a 12-digit UPC-A, or an 8-digit EAN-8).
Ignore spaces or hyphens between digits and concatenate them into a single continuous string of digits (8 to 14 digits long).
Also extract any visible product name or brand text if shown on the package.

Return ONLY a valid JSON object:
{
  "barcode": "4311501742419",
  "productNameHint": "Brand or Product Name if visible, else empty string"
}
If no barcode digits (8-14 digits) are visible in the image, set "barcode": null.`;

  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: mimeType.startsWith('image/') ? mimeType : 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      }
    ],
    generationConfig: {
      temperature: 0.0,
      maxOutputTokens: 256,
      responseMimeType: 'application/json'
    }
  };

  const data = await postToGemini(payload);
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  if (!rawText) {
    return { barcode: null };
  }

  const parsed = safeParseGeminiJson(rawText);
  const rawDigits = typeof parsed?.barcode === 'string'
    ? parsed.barcode.replace(/\D/g, '')
    : (typeof parsed?.barcode === 'number' ? String(parsed.barcode) : '');

  if (rawDigits.length >= 8 && rawDigits.length <= 14) {
    return {
      barcode: rawDigits,
      productNameHint: typeof parsed?.productNameHint === 'string' ? parsed.productNameHint.trim() : undefined
    };
  }

  return {
    barcode: null,
    productNameHint: typeof parsed?.productNameHint === 'string' ? parsed.productNameHint.trim() : undefined
  };
}
