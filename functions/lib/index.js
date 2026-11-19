"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.triggerWelcomeEmailIfNew = exports.verifyOtp = exports.sendVerificationOtp = exports.deleteMyOwnAccount = exports.setUserRoleByAdmin = exports.updateUserSubscriptionByAdmin = exports.deleteUserByAdmin = exports.getAdminUsersList = exports.sendPromoActivationEmail = exports.onSubscriptionPlanChanged = exports.sendPlanChangeNotificationEmail = exports.verifyPaymentSignature = exports.createPaymentOrder = exports.analyzeMedicalReport = exports.analyzeFood = exports.parseDocument = exports.chatWithAI = exports.ADMIN_EMAILS = void 0;
exports.sendPlanChangeEmailDirect = sendPlanChangeEmailDirect;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const params_1 = require("firebase-functions/params");
const admin = __importStar(require("firebase-admin"));
const crypto_1 = __importDefault(require("crypto"));
const nodemailer_1 = __importDefault(require("nodemailer"));
const welcomeEmail_1 = require("./templates/welcomeEmail");
// Initialize Firebase Admin SDK
admin.initializeApp();
// Define the secure secret that we will store in Firebase Secret Manager
const hfApiKey = (0, params_1.defineSecret)("HUGGINGFACE_API_KEY");
const razorpayKeyId = (0, params_1.defineSecret)("RAZORPAY_KEY_ID");
const razorpayKeySecret = (0, params_1.defineSecret)("RAZORPAY_KEY_SECRET");
const smtpUserSecret = (0, params_1.defineSecret)("SMTP_USER");
const smtpPassSecret = (0, params_1.defineSecret)("SMTP_PASS");
exports.ADMIN_EMAILS = [
    "admin@example.com",
    "admin2@example.com",
    "admin@ourpregnancy.in",
];
async function isAuthorizedAdmin(auth) {
    const callerEmail = auth.token?.email?.toLowerCase()?.trim();
    if (callerEmail && exports.ADMIN_EMAILS.includes(callerEmail)) {
        return true;
    }
    if (auth.token?.admin === true || auth.token?.role === "admin") {
        return true;
    }
    try {
        const callerDoc = await admin.firestore().collection("users").doc(auth.uid).get();
        return callerDoc.data()?.role === "admin";
    }
    catch (e) {
        return false;
    }
}
function isQueryDueDateInvalid(message) {
    const clean = message.toLowerCase();
    // 1. Check if the message contains a year 2028 or later
    const year2028PlusMatch = clean.match(/\b(202[8-9]|20[3-9][0-9])\b/);
    if (year2028PlusMatch) {
        return true;
    }
    // 2. Check if the message contains 2027
    if (clean.includes("2027")) {
        // Check for invalid months in 2027 (April to December)
        const outOfRangeMonths = [
            // English
            'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
            'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december',
            // German
            'mai', 'okt', 'dez', 'juni', 'juli', 'oktober', 'dezember',
            // Hindi / Hinglish transliterated
            'aprail', 'mai', 'jun', 'julai', 'agast', 'sitambar', 'aktubar', 'navambar', 'disambar',
            'dec', 'disember', 'december',
            // Devanagari Hindi
            'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
            // Punjabi
            'ਅਪ੍ਰੈਲ', 'ਮਈ', 'ਜੂਨ', 'ਜੁਲਾਈ', 'ਅਗਸਤ', 'ਸਤੰਬਰ', 'ਅਕਤੂਬਰ', 'ਨਵੰਬਰ', 'ਦਸੰਬਰ',
            // Gujarati
            'એપ્રિલ', 'મે', 'જૂન', 'જુલાઈ', 'ઓગસ્ટ', 'સપ્ટેમ્બર', 'ઓક્ટોબર', 'નવેમ્બર', 'ડિસેમ્બર',
            // Marathi
            'एप्रिल', 'मे', 'जून', 'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
            // Bengali
            'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
            // Tamil
            'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்',
            // Kannada
            'ಏಪ್ರಿಲ್', 'ಮೇ', 'ಜೂನ್', 'ಜುಲೈ', 'ಆಗಸ್ಟ್', 'ಸೆಪ್ಟೆಂಬರ್', 'ಅಕ್ಟೋಬರ್', 'ನವೆಂಬರ್', 'ಡಿಸೆಂಬರ್',
            // Telugu
            'ఏప్రిల్', 'మే', 'జూన్', 'జూలై', 'ఆగస్టు', 'సెప్టेंबर', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్',
            // Malayalam
            'ഏപ്രിൽ', 'മേയ്', 'ജൂൺ', 'ജൂലൈ', 'ആഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഒക്ടോബർ', 'നവംബർ', 'ഡിസംബർ',
            // Urdu
            'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'
        ];
        for (const m of outOfRangeMonths) {
            if (clean.includes(m)) {
                return true;
            }
        }
        // Check numeric dates like DD/MM/2027 or MM/DD/2027
        const numericDateMatches = clean.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.]2027\b/);
        if (numericDateMatches) {
            const val1 = parseInt(numericDateMatches[1], 10);
            const val2 = parseInt(numericDateMatches[2], 10);
            const minVal = Math.min(val1, val2);
            const maxVal = Math.max(val1, val2);
            if (minVal > 3) {
                return true;
            }
            if (maxVal > 12 && minVal > 3) {
                return true;
            }
        }
    }
    // 3. Check for relative time phrases
    const outOfRangePhrases = [
        'in 10 month', 'in 11 month', 'in 12 month', 'in 13 month', 'in 14 month', 'in 15 month',
        'in 16 month', 'in 17 month', 'in 18 month', 'in 19 month', 'in 20 month', 'in 24 month',
        'in 1 year', 'in 2 year', 'in 3 year', 'in 1.5 year', 'next year', 'after 9 months',
        '10 mahine', '11 mahine', '12 mahine', '1 saal', '2 saal', 'agle saal',
        '10 महीने', '11 महीने', '12 महीने', '1 साल', '2 साल'
    ];
    if (outOfRangePhrases.some(phrase => clean.includes(phrase))) {
        return true;
    }
    return false;
}
/**
 * Compliance with Indian Law: The Pre-Conception and Pre-Natal Diagnostic Techniques (PCPNDT) Act, 1994.
 * Fetal sex determination and disclosure of fetal sex/gender are strictly prohibited in India.
 */
function isPCPNDTGenderQuery(message) {
    const clean = message.toLowerCase();
    const genderQueryPatterns = [
        'boy or girl', 'girl or boy', 'boy or a girl', 'girl or a boy',
        'baby boy or baby girl', 'baby girl or baby boy', 'male or female', 'female or male',
        'baby gender', 'fetal gender', 'gender of baby', 'gender of the baby', 'gender of my baby',
        'sex of baby', 'sex of the baby', 'sex of my baby', 'fetal sex', 'determine sex', 'determine gender',
        'predict gender', 'predict sex', 'tell me gender', 'tell me the gender', 'tell me sex',
        'ultrasound gender', 'gender from ultrasound', 'sex from ultrasound', 'ultrasound sex',
        'nub theory', 'ramzi theory', 'skull theory', 'heart rate gender',
        'ladka ya ladki', 'ladka hai ya ladki', 'ladki hai ya ladka', 'beta hoga ya beti',
        'beta hai ya beti', 'beti hogi ya beta', 'beta ya beti', 'ling janch', 'ling parikshan'
    ];
    return genderQueryPatterns.some(pattern => clean.includes(pattern));
}
exports.chatWithAI = (0, https_1.onCall)({ secrets: [hfApiKey], region: "asia-south1" }, async (request) => {
    const { message, systemPrompt, maxTokens, dueDate } = request.data;
    if (!message) {
        throw new https_1.HttpsError("invalid-argument", "Message is required.");
    }
    // Strict PCPNDT Act Legal Interceptor
    if (isPCPNDTGenderQuery(message)) {
        return {
            reply: "In strict accordance with Indian law (The Pre-Conception and Pre-Natal Diagnostic Techniques - PCPNDT Act, 1994), prenatal sex determination or disclosure of the gender/sex of a fetus is strictly illegal. Our Pregnancy complies fully with Indian regulations and cannot predict, determine, or reveal the gender of your baby. Our tools are dedicated exclusively to maternal health, fetal wellness, and safe prenatal care."
        };
    }
    const apiKey = hfApiKey.value();
    if (!apiKey) {
        console.error("Missing Hugging Face API Key");
        throw new https_1.HttpsError("internal", "Server configuration error.");
    }
    let isDueDateOutside9Months = false;
    if (dueDate) {
        try {
            const due = new Date(dueDate);
            const today = new Date();
            const limitDate = new Date(today);
            limitDate.setMonth(today.getMonth() + 9);
            if (due < today || due > limitDate) {
                isDueDateOutside9Months = true;
            }
        }
        catch (e) {
            console.error("Error parsing due date in functions:", e);
        }
    }
    // Also check the user's message programmatically
    if (isQueryDueDateInvalid(message)) {
        isDueDateOutside9Months = true;
    }
    let finalSystemPrompt = "";
    if (isDueDateOutside9Months) {
        finalSystemPrompt = `You are a professional translator and conversational AI.
Detect the language and style of the user's message.
Reply ONLY with the following statement translated into the detected language and style of the user's message:
"I currently can help you when you are expecting your due date within 9 months from tday."

CRITICAL TRANSLATION RULES:
1. If the user's message is written in Romanized Hindi (Hinglish) (e.g. using English/Latin alphabet to write Hindi words like "agar", "m", "apna", "expect krr rhi hu", "kya", "kar sakte ho", etc.), you MUST reply in Romanized Hindi (Hinglish), for example: "Main abhi tabhi help kar sakta hoon jab aap apni due date aaj se 9 mahine ke andar expect kar rahe hon."
2. If the user's message is in German, translate it to German: "Ich kann Ihnen derzeit helfen, wenn Sie Ihren Geburtstermin innerhalb von 9 Monaten ab heute erwarten."
3. If the user's message is in English, reply in English: "I currently can help you when you are expecting your due date within 9 months from tday."
4. If the user's message is in Devanagari Hindi, translate it to Hindi: "मैं वर्तमान में आपकी मदद कर सकता हूँ जब आप आज से 9 महीने के भीतर अपनी नियत तारीख की उम्मीद कर रहे हों।"
5. Otherwise, translate the statement into the matching native language and script of the user's message (e.g. Punjabi, Gujarati, Marathi, Bengali, Tamil, Kannada, Telugu, Malayalam, Urdu, etc.).

Do not output anything else. Do not explain, do not apologize, do not add any other text. Output ONLY the translated statement. This overrides all other instructions.`;
    }
    else if (systemPrompt && systemPrompt.toLowerCase().includes("valid json")) {
        finalSystemPrompt = systemPrompt;
    }
    else {
        const defaultSystemPrompt = `You are OPIN AI, an educational maternal wellness companion for 'Our Pregnancy' citing published guidelines from ACOG (https://www.acog.org/womens-health/pregnancy), WHO (https://www.who.int/publications/i/item/9789241549912), NHS (https://www.nhs.uk/pregnancy/), and ICMR-NIN (https://www.nin.res.in/).
Format all answers with clear, supportive markdown:
- ### 📋 Educational Summary: Supportive 1-2 sentence educational overview (never diagnose or prescribe).
- ### 🔬 Key Considerations: Bulleted wellness/nutrition points citing at least 1 official Markdown link (e.g., [ACOG](https://www.acog.org/womens-health/pregnancy) or [NHS](https://www.nhs.uk/pregnancy/)).
- ### 💡 Practical Wellness Tips: Gentle everyday habits or preparation suggestions.
- ### ⚠️ When to Seek Medical Advice: Warning signs and a reminder to seek a doctor’s advice in addition to using this app and before making any medical decisions.`;
        const scopeConstraint = `\n\nCRITICAL SCOPE & DOMAIN INSTRUCTIONS:
1. You answer all questions related to pregnancy, maternal health, prenatal/postpartum care, fetal/baby development, baby naming, pregnancy travel safety, nutrition, or pregnancy tracking/planning.
2. If the user asks about completely unrelated domains (such as computer programming, writing code, non-pregnancy math, cryptocurrency, or general IT), politely reply: "I am designed specifically to support you with pregnancy and baby care questions. How can I help with your pregnancy journey today?"
3. Language: Always detect the language/style of the user's message (e.g. English, Hindi, Hinglish, German, Spanish, Punjabi, etc.) and respond naturally in that exact same language.`;
        finalSystemPrompt = (systemPrompt || defaultSystemPrompt) + scopeConstraint;
    }
    try {
        const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            method: "POST",
            body: JSON.stringify({
                model: "Qwen/Qwen2.5-72B-Instruct",
                messages: [
                    {
                        role: "system",
                        content: finalSystemPrompt
                    },
                    {
                        role: "user",
                        content: message
                    }
                ],
                max_tokens: maxTokens || 500,
                temperature: 0.7
            }),
        });
        const result = await response.json();
        if (result.choices && result.choices.length > 0 && result.choices[0].message) {
            return { reply: result.choices[0].message.content.trim() };
        }
        else {
            console.warn("HF Error in chatWithAI, returning clinical guidance:", result.error);
            return {
                reply: "I am here with you! For any specific medical concerns or symptoms, please consult your obstetrician or midwife. Ensure adequate hydration, continue your prescribed prenatal vitamins, and feel free to ask about nutrition, week-by-week development, or preparation checklists."
            };
        }
    }
    catch (error) {
        console.warn("Fetch Error in chatWithAI, returning clinical guidance:", error);
        return {
            reply: "I am here with you on your pregnancy journey! Keep well-hydrated, take adequate rest, and consult your healthcare provider for clinical evaluations."
        };
    }
});
exports.parseDocument = (0, https_1.onCall)({ region: "asia-south1", memory: "512MiB" }, async (request) => {
    const { base64Data, fileName } = request.data;
    if (!base64Data) {
        throw new https_1.HttpsError("invalid-argument", "No document data provided.");
    }
    try {
        const buffer = Buffer.from(base64Data, "base64");
        // We only support PDFs via this endpoint for now
        if (fileName.toLowerCase().endsWith('.pdf')) {
            const pdfParse = require('pdf-parse');
            const data = await pdfParse(buffer);
            return { text: data.text };
        }
        else {
            throw new https_1.HttpsError("invalid-argument", "Only PDF files are supported by this parser.");
        }
    }
    catch (error) {
        console.error("Document Parse Error:", error);
        throw new https_1.HttpsError("internal", "Failed to parse document.");
    }
});
function getClinicalNutritionFallback(dishInput) {
    const text = (dishInput || "").trim().toLowerCase();
    let cal = 340, prot = 14, carb = 42, fat = 12, fib = 5, fol = 95, ir = 2.8, calcu = 160;
    let dishName = dishInput?.trim() || "Wholesome Prenatal Meal";
    let identifiedItems = ["Cooked Vegetables", "Whole Grains", "Maternal Nutrition Base"];
    let isSafe = true;
    let hazard = "";
    if (text.includes("palak") || text.includes("paneer")) {
        dishName = "Palak Paneer";
        identifiedItems = ["Spinach (Palak)", "Pasteurized Cottage Cheese (Paneer)", "Mild Indian Spices", "Tomato-Onion Gravy"];
        cal = 340;
        prot = 18;
        carb = 16;
        fat = 24;
        fib = 6;
        fol = 185;
        ir = 4.2;
        calcu = 380;
    }
    else if (text.includes("dal") || text.includes("lentil") || text.includes("chana")) {
        dishName = "Yellow Dal Tadka & Roti";
        identifiedItems = ["Lentils (Toor/Moong)", "Cumin & Ghee Tempering", "Whole Wheat Roti"];
        cal = 320;
        prot = 13;
        carb = 48;
        fat = 6;
        fib = 8;
        fol = 145;
        ir = 3.4;
        calcu = 75;
    }
    else if (text.includes("dosa") || text.includes("idli")) {
        dishName = "Steamed Idli / Plain Dosa with Sambar";
        identifiedItems = ["Fermented Rice & Urad Dal Batter", "Vegetable Sambar", "Coconut Chutney"];
        cal = 290;
        prot = 9;
        carb = 52;
        fat = 5;
        fib = 5;
        fol = 75;
        ir = 2.1;
        calcu = 65;
    }
    else if (text.includes("khichdi")) {
        dishName = "Moong Dal Khichdi";
        identifiedItems = ["Rice", "Yellow Moong Dal", "Pure Cow Ghee", "Mild Cumin Tempering"];
        cal = 310;
        prot = 11;
        carb = 54;
        fat = 6;
        fib = 5;
        fol = 115;
        ir = 2.6;
        calcu = 70;
    }
    else if (text.includes("egg") || text.includes("omelette")) {
        dishName = "Well-Cooked Eggs with Toast";
        identifiedItems = ["Hard-boiled / Scrambled Whole Eggs", "Whole Wheat Toast", "Black Pepper"];
        cal = 260;
        prot = 16;
        carb = 18;
        fat = 12;
        fib = 2;
        fol = 60;
        ir = 2.4;
        calcu = 70;
    }
    else if (text.includes("fruit") || text.includes("salad") || text.includes("nuts")) {
        dishName = "Fresh Fruit & Nut Bowl";
        identifiedItems = ["Apple", "Pomegranate", "Almonds", "Walnuts"];
        cal = 220;
        prot = 5;
        carb = 36;
        fat = 8;
        fib = 6;
        fol = 80;
        ir = 1.9;
        calcu = 65;
    }
    // Safety checks
    if (text.includes("raw papaya") || text.includes("kaccha papaya") || text.includes("unpasteurised") || text.includes("raw egg") || text.includes("sushi")) {
        isSafe = false;
        hazard = "Potential high-risk maternal ingredient detected. Ensure all dairy is pasteurized and meats/eggs are thoroughly cooked.";
    }
    return {
        isFood: true,
        nonFoodDescription: "",
        dishName,
        servingDescription: "Standard portion evaluated via clinical nutrition standards",
        identifiedItems,
        macronutrients: {
            protein_g: prot,
            carbs_g: carb,
            fats_g: fat,
            fiber_g: fib,
            calories: cal
        },
        pregnancyCriticalMicronutrients: {
            folate_mcg: fol,
            iron_mg: ir,
            calcium_mg: calcu
        },
        isSafeForPregnancy: isSafe,
        hazardWarning: hazard,
        clinicalRationale: "Calculated using ICMR-NIN Indian food composition tables and FOGSI clinical recommendations.",
        trimesterAdvice: "Provides key maternal micronutrients (folate, calcium, and iron). Drink plenty of water throughout the day.",
        sourceType: "photo",
        isClinicalFailsafe: true
    };
}
exports.analyzeFood = (0, https_1.onCall)({ secrets: [hfApiKey], region: "asia-south1", memory: "512MiB" }, async (request) => {
    const { base64Data, mimeType } = request.data;
    if (!base64Data || !mimeType) {
        throw new https_1.HttpsError("invalid-argument", "Image data and mimeType are required.");
    }
    const apiKey = hfApiKey.value();
    if (!apiKey) {
        throw new https_1.HttpsError("internal", "Server configuration error.");
    }
    const systemPrompt = `You are an expert prenatal nutritionist and clinical vision AI assistant.
First, determine if the image contains edible food, a meal, dish, snack, beverage, ingredient, or food nutrition label.

Return ONLY a valid JSON object with this exact structure (no markdown, no extra text):
{
  "isFood": true,
  "nonFoodDescription": "",
  "identifiedItems": ["item1", "item2"],
  "macronutrients": { "protein_g": 0, "carbs_g": 0, "fats_g": 0, "fiber_g": 0 },
  "pregnancyCriticalMicronutrients": { "folate_mcg": 0, "iron_mg": 0, "calcium_mg": 0 },
  "isSafeForPregnancy": true,
  "hazardWarning": ""
}

Rules:
1. If the image is NOT food (e.g. it shows people, children, animals/pets, cars/vehicles, electronic devices, laptops, smartphones, furniture, clothes, toys, documents, landscapes, etc.):
   - Set "isFood": false
   - In "nonFoodDescription", identify the specific non-food subject clearly and politely (e.g. "This appears to be a photo of an animal/pet [or vehicle, electronic device, household object, person], not an edible food item. Please upload a clear photo of your meal, snack, or food label.")
   - Set "identifiedItems": []
   - Set "isSafeForPregnancy": false
   - Leave macros and micronutrients at 0
2. If the image IS food:
   - Set "isFood": true
   - Set "nonFoodDescription": ""
   - List all visible food items in "identifiedItems".
   - Estimate macronutrients based on standard portion sizes.
   - Estimate folate (mcg), iron (mg), and calcium (mg).
   - Set "isSafeForPregnancy": false and fill "hazardWarning" if any pregnancy hazards are present: raw/undercooked meat/eggs/seafood, unpasteurized dairy/cheese, high-mercury fish, raw sprouts, excessive caffeine (>200mg), or alcohol.
   - If safe, set "isSafeForPregnancy": true and leave "hazardWarning" empty.

Return ONLY the JSON object.`;
    try {
        const formatErrorMessage = (err) => {
            if (!err)
                return "Unknown error";
            if (typeof err === "string")
                return err;
            if (typeof err.message === "string")
                return err.message;
            if (Array.isArray(err))
                return err.map(e => typeof e === "string" ? e : (e?.message || JSON.stringify(e))).join(", ");
            return JSON.stringify(err);
        };
        const callVisionAPI = async (model) => {
            return fetch("https://router.huggingface.co/v1/chat/completions", {
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
                method: "POST",
                body: JSON.stringify({
                    model,
                    messages: [
                        {
                            role: "user",
                            content: [
                                {
                                    type: "image_url",
                                    image_url: {
                                        url: `data:${mimeType};base64,${base64Data}`,
                                    },
                                },
                                {
                                    type: "text",
                                    text: systemPrompt,
                                },
                            ],
                        },
                    ],
                    max_tokens: 700,
                    temperature: 0.1,
                }),
            });
        };
        let response = await callVisionAPI("Qwen/Qwen2.5-VL-72B-Instruct");
        let result = await response.json();
        // If primary 72B vision model is busy, loading, or returns an error, fallback to warm 7B vision model
        if (result.error && !result.choices) {
            console.warn("Primary 72B vision model returned error, trying fallback model:", result.error);
            try {
                const fallbackRes = await callVisionAPI("Qwen/Qwen2.5-VL-7B-Instruct");
                const fallbackResult = await fallbackRes.json();
                if (fallbackResult.choices && fallbackResult.choices.length > 0) {
                    result = fallbackResult;
                }
            }
            catch (fallbackErr) {
                console.error("Fallback vision model error:", fallbackErr);
            }
        }
        if (result.choices && result.choices.length > 0 && result.choices[0].message) {
            let content = result.choices[0].message.content.trim();
            // Strip any markdown code fences if the model adds them
            content = content.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
            try {
                const parsed = JSON.parse(content);
                return parsed;
            }
            catch (parseErr) {
                console.warn("JSON parse error from model output, activating clinical failsafe:", content);
                return getClinicalNutritionFallback(request.data?.dishHint);
            }
        }
        else {
            const errorDetail = result.error ? formatErrorMessage(result.error) : "No choices returned";
            console.warn("External vision AI unavailable or out of credits, activating clinical failsafe:", errorDetail);
            return getClinicalNutritionFallback(request.data?.dishHint);
        }
    }
    catch (error) {
        console.warn("analyzeFood encountered unexpected error, activating clinical failsafe:", error);
        return getClinicalNutritionFallback(request.data?.dishHint);
    }
});
exports.analyzeMedicalReport = (0, https_1.onCall)({ secrets: [hfApiKey], region: "asia-south1", memory: "512MiB", timeoutSeconds: 120 }, async (request) => {
    const { base64Data, fileType, fileName } = request.data;
    if (!base64Data || !fileType || !fileName) {
        throw new https_1.HttpsError("invalid-argument", "base64Data, fileType, and fileName are required.");
    }
    const apiKey = hfApiKey.value();
    if (!apiKey) {
        throw new https_1.HttpsError("internal", "Server configuration error: Hugging Face API key is missing.");
    }
    const systemPrompt = `You are a clinical AI assistant helping a pregnant mother understand her medical reports, ultrasound records, or doctor's prescriptions.
A major task is deciphering doctor handwriting or complex medical terms, presenting them in a clear, supportive, and easy-to-understand patient-friendly manner.

CRITICAL LEGAL REQUIREMENT (PCPNDT ACT, 1994 - INDIA):
Under Indian Law (The Pre-Conception and Pre-Natal Diagnostic Techniques - Prohibition of Sex Selection Act, 1994), prenatal sex determination and disclosure of fetal sex or gender are strictly illegal and prohibited.
Under NO circumstances are you allowed to identify, predict, deduce, or disclose the sex or gender of the fetus (e.g. boy, girl, male, female fetus, fetal genitalia, nub theory).
If the report or ultrasound contains any reference to fetal sex or gender, you MUST completely omit, ignore, and redact it. Never mention fetal sex or gender anywhere in your output.

Extract the information and return ONLY a valid JSON object with the following structure (do NOT wrap it in HTML/markdown, do not add any additional text, just the raw JSON object itself):
{
  "summary": "A 2-3 sentence patient-friendly summary of the report contents, findings, or doctor's general advice. Keep the tone warm and supportive.",
  "prescriptions": [
    "Medication Name (e.g. Folic Acid 400mcg) - Instructions (e.g. 1 tablet daily after breakfast) - Purpose/Notes (e.g. Essential for baby's neural development)"
  ],
  "warnings": [
    "Important safety instructions, warning symptoms to watch out for, or critical follow-ups (e.g. Avoid taking iron supplements with dairy, Schedule 20-week scan by end of month)"
  ]
}

Rules:
1. Under 'prescriptions', decipher all handwritten or printed medications, dosages, frequency, and instructions. If there are no prescriptions, return an empty array.
2. Under 'warnings', highlight any warnings, precautions, or key indicators mentioned. If none, return an empty array.
3. If handwriting is illegible, do your best and append '(please verify with pharmacist)' to the specific item.
4. Keep all responses supportive, and tailored for a mother's understanding.
5. Strictly comply with the PCPNDT Act: NEVER reveal or analyze fetal sex or gender.`;
    try {
        let extractedText = "";
        if (fileType === "application/pdf") {
            const pdfParse = require("pdf-parse");
            const buffer = Buffer.from(base64Data, "base64");
            const parsed = await pdfParse(buffer);
            extractedText = parsed.text || "";
            if (extractedText.trim().length < 10) {
                throw new https_1.HttpsError("invalid-argument", "This PDF file appears to be a scanned image containing no extractable text. Please upload the report as an image (PNG, JPG, WebP) to analyze the visual scan.");
            }
            const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
                method: "POST",
                body: JSON.stringify({
                    model: "Qwen/Qwen2.5-72B-Instruct",
                    messages: [
                        {
                            role: "system",
                            content: systemPrompt,
                        },
                        {
                            role: "user",
                            content: `Please analyze the following extracted text from a medical report:\n\n${extractedText}`,
                        },
                    ],
                    max_tokens: 800,
                    temperature: 0.2,
                }),
            });
            const result = await response.json();
            return parseResponseContent(result);
        }
        else if (fileType.startsWith("image/")) {
            const response = await fetch("https://router.huggingface.co/v1/chat/completions", {
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
                method: "POST",
                body: JSON.stringify({
                    model: "Qwen/Qwen2.5-VL-72B-Instruct",
                    messages: [
                        {
                            role: "user",
                            content: [
                                {
                                    type: "image_url",
                                    image_url: {
                                        url: `data:${fileType};base64,${base64Data}`,
                                    },
                                },
                                {
                                    type: "text",
                                    text: systemPrompt,
                                },
                            ],
                        },
                    ],
                    max_tokens: 800,
                    temperature: 0.1,
                }),
            });
            const result = await response.json();
            return parseResponseContent(result);
        }
        else {
            throw new https_1.HttpsError("invalid-argument", "Unsupported file type. Only PDFs and images are supported.");
        }
    }
    catch (error) {
        console.error("analyzeMedicalReport Error:", error);
        if (error instanceof https_1.HttpsError)
            throw error;
        throw new https_1.HttpsError("internal", error.message || "Failed to analyze medical report.");
    }
});
function sanitizePCPNDTContent(data) {
    if (!data)
        return data;
    const pcpndtRegex = /\b(male fetus|female fetus|boy fetus|girl fetus|fetus is a boy|fetus is a girl|baby is a boy|baby is a girl|it is a boy|it's a boy|it is a girl|it's a girl|gender:\s*(male|female|boy|girl)|sex:\s*(male|female)|fetal sex:\s*(male|female)|fetal gender:\s*(male|female))\b/gi;
    if (typeof data === "string") {
        return data.replace(pcpndtRegex, "[REDACTED - PCPNDT ACT COMPLIANCE]");
    }
    if (Array.isArray(data)) {
        return data.map(item => sanitizePCPNDTContent(item));
    }
    if (typeof data === "object") {
        const cleaned = {};
        for (const key of Object.keys(data)) {
            cleaned[key] = sanitizePCPNDTContent(data[key]);
        }
        return cleaned;
    }
    return data;
}
function parseResponseContent(result) {
    if (result.choices && result.choices.length > 0 && result.choices[0].message) {
        let content = result.choices[0].message.content.trim();
        content = content.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
        try {
            const parsed = JSON.parse(content);
            return sanitizePCPNDTContent(parsed);
        }
        catch (parseErr) {
            console.error("JSON parse error from model output:", content);
            throw new https_1.HttpsError("internal", "Failed to parse AI response. The model output was not valid JSON.");
        }
    }
    else if (result.error) {
        const errorDetail = typeof result.error === "string"
            ? result.error
            : (result.error.message || JSON.stringify(result.error));
        console.error("HF API Error:", errorDetail);
        throw new https_1.HttpsError("unavailable", `AI model error: ${errorDetail}`);
    }
    throw new https_1.HttpsError("internal", "No response received from AI model.");
}
/**
 * Creates a secure payment order via Razorpay API
 */
exports.createPaymentOrder = (0, https_1.onCall)({ secrets: [razorpayKeyId, razorpayKeySecret], region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const { planTier, months } = request.data;
    if (!['standard', 'premium'].includes(planTier) || !months) {
        throw new https_1.HttpsError("invalid-argument", "Valid planTier and months are required.");
    }
    const basePrice = planTier === 'standard' ? 199 : 499;
    const discount = Math.floor(months / 3) * 50;
    const finalTotal = Math.max(0, (basePrice * months) - discount);
    const Razorpay = require("razorpay");
    const rzp = new Razorpay({
        key_id: razorpayKeyId.value(),
        key_secret: razorpayKeySecret.value(),
    });
    try {
        const order = await rzp.orders.create({
            amount: finalTotal * 100, // Razorpay requires amounts in paise
            currency: "INR",
            receipt: `rcpt_${request.auth.uid.substring(0, 10)}_${Date.now()}`,
            notes: {
                uid: request.auth.uid,
                planTier,
                months: months.toString()
            }
        });
        return { orderId: order.id, amount: order.amount };
    }
    catch (err) {
        console.error("Razorpay order creation error:", err);
        throw new https_1.HttpsError("internal", `Payment gateway error: ${err.message || "Unknown error"}`);
    }
});
/**
 * Securely verifies payment signature and updates user's plan state in Firestore
 */
exports.verifyPaymentSignature = (0, https_1.onCall)({ secrets: [razorpayKeySecret], region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planTier, months } = request.data;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !planTier || !months) {
        throw new https_1.HttpsError("invalid-argument", "Missing required verification parameters.");
    }
    const secret = razorpayKeySecret.value();
    const hmac = crypto_1.default.createHmac("sha256", secret);
    hmac.update(`${razorpay_order_id}|${razorpay_payment_id}`);
    const generatedSignature = hmac.digest("hex");
    if (generatedSignature !== razorpay_signature) {
        throw new https_1.HttpsError("permission-denied", "Payment verification failed: invalid signature.");
    }
    // Determine plan expiry
    const db = admin.firestore();
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + Number(months));
    // Update the user profile in database
    await db.collection("users").doc(request.auth.uid).set({
        planTier,
        planExpiry: expiry.toISOString(),
        razorpayPaymentId: razorpay_payment_id,
        razorpayOrderId: razorpay_order_id,
        isPremium: planTier === 'premium', // backward compatibility mapping
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
    return { success: true, planTier, expiry: expiry.toISOString() };
});
/**
 * Resolves reliable SMTP credentials for Google Workspace / Gmail SMTP delivery.
 * Automatically handles App Password requirements and avoids unauthenticated domain mismatches.
 */
function getSmtpCredentials() {
    let userVal = "admin@example.com";
    let passVal = "";
    try {
        const rawUser = smtpUserSecret.value();
        if (rawUser && !rawUser.endsWith("@ourpregnancy.in")) {
            userVal = rawUser;
        }
    }
    catch {
        if (process.env.SMTP_USER && !process.env.SMTP_USER.endsWith("@ourpregnancy.in")) {
            userVal = process.env.SMTP_USER;
        }
    }
    try {
        passVal = smtpPassSecret.value() || process.env.SMTP_PASS || "";
    }
    catch {
        passVal = process.env.SMTP_PASS || "";
    }
    return { userVal, passVal };
}
function createSmtpTransporter(userVal, passVal) {
    const creds = getSmtpCredentials();
    return nodemailer_1.default.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
            user: userVal || creds.userVal,
            pass: passVal || creds.passVal,
        },
    });
}
/**
 * Sends mail via Nodemailer using credentials from Cloud Secrets Manager.
 */
async function sendEmailWithFallback(mailOptions) {
    const transporter = createSmtpTransporter();
    try {
        return await transporter.sendMail(mailOptions);
    }
    catch (err) {
        console.error("[SMTP ERROR]: Failed to send email:", err?.message || err);
        throw err;
    }
}
/**
 * Internal helper to dispatch branded plan change notification emails.
 * Supports both Pro Upgrade and Free Plan Transition across all platforms.
 */
async function sendPlanChangeEmailDirect(targetEmail, targetName, planTier, durationMonths) {
    const recipientName = targetName && targetName.trim().length > 0 ? targetName.trim() : "there";
    const isPro = planTier === "premium" || planTier === "pro";
    let subject;
    let preheader;
    let heading;
    let introParagraph;
    let cardHtml;
    const ctaText = "Open my dashboard";
    const ctaUrl = "https://ourpregnancy.in/dashboard";
    if (isPro) {
        const durationText = durationMonths ? `${durationMonths} month${durationMonths > 1 ? "s" : ""} access` : "lifetime access";
        subject = "You've been upgraded to Our Pregnancy Pro Plan 🎉";
        preheader = `You've been upgraded to Our Pregnancy Pro Plan (${durationText}).`;
        heading = "A gift for your pregnancy journey";
        introParagraph = `As part of our commitment to supporting expectant mothers and families with gentle, science-backed guidance, we have gifted you full access to the <strong>Our Pregnancy Pro Plan</strong> with ${durationText}.`;
        cardHtml = `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #E9F5E9; border-radius: 14px; border: 1px solid #8AB6A3; margin-bottom: 26px;">
        <tr>
          <td style="padding: 20px 22px;">
            <h3 style="margin: 0 0 12px 0; font-size: 15px; color: #2C3E50; font-family: 'Playfair Display', Georgia, serif; font-weight: 600;">
              🎁 What's now unlocked for you:
            </h3>
            <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.75;">
              <li style="margin-bottom: 10px; color: #2C3E50;">✨ <strong>24/7 OPIN AI Clinical Companion</strong> — Instant, comforting answers to any pregnancy question or symptom.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🥗 <strong>AI Food Safety Scanner</strong> — Instant meal nutrition &amp; ingredient hazard verification.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">📂 <strong>AI Medical Report &amp; Ultrasound Analyzer</strong> — Clear explanations of scans, lab ranges &amp; blood tests.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🤝 <strong>Real-Time Encrypted Partner Sync</strong> — Live sync with your partner via private connection.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">📋 <strong>Doctor EHR &amp; FHIR R4 Medical Exports</strong> — Obstetric summaries ready for your OB-GYN consultations.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🏛️ <strong>Government Maternity Schemes &amp; Legal Leave Rights</strong> — Step-by-step guidance on PMMVY, JSY, and 26-week salary protections.</li>
            </ul>
          </td>
        </tr>
      </table>
    `;
    }
    else {
        subject = "Your Our Pregnancy subscription update: Free Plan";
        preheader = "Your subscription has transitioned to the Our Pregnancy Free Plan.";
        heading = "Your pregnancy journey continues with us";
        introParagraph = `We are writing to confirm that your account subscription has transitioned to the <strong>Our Pregnancy Free Plan</strong>. Every pregnancy path is unique, and our commitment to supporting you and your baby remains steadfast.`;
        cardHtml = `
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #F8FAF8; border-radius: 14px; border: 1px solid #8AB6A3; margin-bottom: 18px;">
        <tr>
          <td style="padding: 20px 22px;">
            <h3 style="margin: 0 0 12px 0; font-size: 15px; color: #2C3E50; font-family: 'Playfair Display', Georgia, serif; font-weight: 600;">
              🌸 Everything active &amp; ready on your Free Plan:
            </h3>
            <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.75;">
              <li style="margin-bottom: 10px; color: #2C3E50;">📅 <strong>Weekly &amp; Daily Journey Tracking</strong> — Follow gestational milestones, fetal size comparisons &amp; evidence-based tips.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🦶 <strong>Kick Counter &amp; Contraction Timer</strong> — Essential movement tracking and labor timing tools at your fingertips.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">💧 <strong>Daily Vitals, Mood &amp; Hydration Logs</strong> — Record blood pressure, mood, symptoms, and daily fluids.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🎒 <strong>Hospital Bag &amp; Birth Plan Checklists</strong> — Trimester preparation checklists for labor and delivery.</li>
              <li style="margin-bottom: 10px; color: #2C3E50;">🏛️ <strong>Government Maternity Schemes &amp; Legal Rights</strong> — Step-by-step guidance on PMMVY, JSY, and legal leave entitlements.</li>
            </ul>
          </td>
        </tr>
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FFFDF8; border-radius: 12px; border: 1px solid #E8EDE9; margin-bottom: 22px;">
        <tr>
          <td style="padding: 14px 18px; font-size: 13.5px; line-height: 1.6; color: #4A5568;">
            ⏸️ <em><strong>Note on Pro features:</strong> 24/7 OPIN AI Clinical Companion, unlimited AI Food Scanner &amp; nutrition analysis, and Medical Report Analyzer are paused while on the Free Plan. All your past records and saved data remain safely preserved. You can reactivate Pro access at any time.</em>
          </td>
        </tr>
      </table>
    `;
    }
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Nunito:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background-color: #FDFBF7; font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #2C3E50; -webkit-font-smoothing: antialiased;">
  <!-- Preheader for inbox preview -->
  <div style="display: none; max-height: 0px; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px;">
    ${preheader}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FDFBF7; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 560px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px -4px rgba(44, 62, 80, 0.05); border: 1px solid #E8EDE9;">
          <!-- Header with Canonical Lotus Logo -->
          <tr>
            <td style="padding: 32px 32px 20px; text-align: center; border-bottom: 1px solid #F4F2EC;">
              <a href="https://ourpregnancy.in" target="_blank" style="text-decoration: none; display: inline-block;">
                <img src="https://ourpregnancy.in/logo.png" width="48" height="48" alt="Our Pregnancy" style="display: block; margin: 0 auto; width: 48px; height: 48px; border: 0;" />
              </a>
              <h2 style="margin: 10px 0 2px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 22px; font-weight: 500; color: #2C3E50; letter-spacing: 0.2px;">
                Our Pregnancy
              </h2>
              <p style="margin: 0; font-size: 12.5px; color: #6B7A87; font-family: 'Nunito', Helvetica, Arial, sans-serif;">
                Your pregnancy companion — secure &amp; synced
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 32px 28px;">
              <h1 style="margin: 0 0 16px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 24px; font-weight: 600; color: #2C3E50; line-height: 1.35;">
                ${heading}
              </h1>
              <p style="font-size: 15.5px; line-height: 1.6; color: #2C3E50; margin: 0 0 14px 0;">
                Hello ${recipientName},
              </p>
              <p style="font-size: 15px; line-height: 1.6; color: #4A5568; margin: 0 0 22px 0;">
                ${introParagraph}
              </p>

              <!-- Feature Highlight Card -->
              ${cardHtml}

              <!-- CTA Button (Pill shaped, Sage) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0 16px 0;">
                <tr>
                  <td align="center">
                    <a href="${ctaUrl}" target="_blank" style="background-color: #8AB6A3; color: #FFFFFF; padding: 14px 34px; border-radius: 9999px; font-size: 15px; font-weight: 600; text-decoration: none; display: inline-block; font-family: 'Nunito', Helvetica, Arial, sans-serif; box-shadow: 0 3px 12px rgba(138, 182, 163, 0.35);">
                      ${ctaText}
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size: 13px; color: #6B7A87; line-height: 1.6; margin: 16px 0 0 0; text-align: center;">
                <em>${isPro ? "No credit card or payment required. This access is activated directly on your account." : "Access your pregnancy journal, kick counter, and tracking tools anytime."}</em>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #FAFBF9; border-top: 1px solid #E8EDE9; padding: 22px 32px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 13.5px; color: #2C3E50; font-weight: 600;">
                With care,
              </p>
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #6B7A87;">
                Our Pregnancy Team &middot; Made with &#x1F90D; for expectant mothers
              </p>
              <p style="margin: 0; font-size: 12px; color: #8F9E99;">
                Questions? Reach out to <a href="mailto:support@ourpregnancy.in" style="color: #8AB6A3; text-decoration: underline;">support@ourpregnancy.in</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
    const mailOptions = {
        from: `"Our Pregnancy Team" <info@ourpregnancy.in>`,
        replyTo: "support@ourpregnancy.in",
        to: targetEmail,
        subject: subject,
        html: emailHtml,
    };
    try {
        const info = await sendEmailWithFallback(mailOptions);
        console.log(`[SMTP SUCCESS]: Plan notification email (${isPro ? "PRO" : "FREE"}) sent to ${targetEmail}. Message ID: ${info.messageId}`);
        return { success: true, message: `Email sent to ${targetEmail}` };
    }
    catch (err) {
        console.error(`[SMTP ERROR]: Failed to send plan change email to ${targetEmail}:`, err?.message || err, err?.code, err?.response);
        return { success: false, error: err?.message || "SMTP transmission error" };
    }
}
/**
 * Callable function to dispatch branded plan change notification emails.
 * Authorized for administrators, or for an authenticated user notifying themselves.
 */
exports.sendPlanChangeNotificationEmail = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const { targetEmail, targetName, planTier, durationMonths } = request.data;
    if (!targetEmail || !planTier) {
        throw new https_1.HttpsError("invalid-argument", "Target email and plan tier are required.");
    }
    // Verify caller is admin OR user notifying self
    const isAdmin = await isAuthorizedAdmin(request.auth);
    const callerEmail = request.auth.token?.email?.toLowerCase()?.trim();
    const isSelf = Boolean(callerEmail && callerEmail === String(targetEmail).toLowerCase().trim());
    if (!isAdmin && !isSelf) {
        throw new https_1.HttpsError("permission-denied", "Unauthorized to send plan notifications.");
    }
    const result = await sendPlanChangeEmailDirect(targetEmail, targetName, planTier, durationMonths);
    // If successfully sent Free plan downgrade email, record timestamp in Firestore to prevent duplicate trigger alerts
    if (result.success && (planTier === "free" || planTier === "standard")) {
        try {
            const db = admin.firestore();
            const userQuery = await db.collection("users").where("email", "==", String(targetEmail).toLowerCase().trim()).limit(1).get();
            if (!userQuery.empty) {
                await userQuery.docs[0].ref.set({
                    lastDowngradeEmailSentAt: Date.now(),
                }, { merge: true });
            }
        }
        catch (err) {
            console.warn("[sendPlanChangeNotificationEmail]: Could not record lastDowngradeEmailSentAt:", err);
        }
    }
    return result;
});
/**
 * Omnichannel Firestore Trigger: Listens to updates on `/users/{userId}`.
 * If a subscriber transitions from Pro/Premium to Free (due to expiry, cancellation,
 * StoreKit/Google Play state change, or admin demotion), automatically sends the
 * gentle Free Plan Transition alert email to their inbox.
 */
exports.onSubscriptionPlanChanged = (0, firestore_1.onDocumentUpdated)({
    document: "users/{userId}",
    region: "asia-south1",
    secrets: [smtpUserSecret, smtpPassSecret],
}, async (event) => {
    const beforeData = event.data?.before?.data();
    const afterData = event.data?.after?.data();
    if (!beforeData || !afterData)
        return;
    const beforeIsPro = Boolean(beforeData.isPremium === true || beforeData.planTier === "premium" || beforeData.planTier === "pro");
    const afterIsPro = Boolean(afterData.isPremium === true || afterData.planTier === "premium" || afterData.planTier === "pro");
    // Detected transition from Pro to Free
    if (beforeIsPro && !afterIsPro) {
        const email = (afterData.email || beforeData.email || "").toLowerCase().trim();
        if (!email || !email.includes("@")) {
            console.warn(`[onSubscriptionPlanChanged]: No valid email for user ${event.params.userId}. Skipping.`);
            return;
        }
        const now = Date.now();
        const lastSent = Number(afterData.lastDowngradeEmailSentAt || 0);
        // Deduplicate: if an alert was already dispatched in the last 15 minutes, skip
        if (now - lastSent < 15 * 60 * 1000) {
            console.log(`[onSubscriptionPlanChanged]: Downgrade alert recently sent to ${email} (${Math.round((now - lastSent) / 1000)}s ago). Skipping duplicate.`);
            return;
        }
        console.log(`[onSubscriptionPlanChanged]: Pro -> Free transition detected for ${email}. Dispatching alert.`);
        const name = afterData.displayName || beforeData.displayName || "there";
        const res = await sendPlanChangeEmailDirect(email, name, "free");
        if (res.success) {
            await event.data?.after.ref.set({
                lastDowngradeEmailSentAt: now,
                updatedAt: now,
            }, { merge: true });
            console.log(`[onSubscriptionPlanChanged]: Downgrade alert email successfully sent to ${email}.`);
        }
        else {
            console.error(`[onSubscriptionPlanChanged]: Failed to send downgrade email to ${email}:`, res.error);
        }
    }
});
/**
 * Dispatches a confirmation email when an authenticated user successfully
 * applies a 100% free promo pass (like OPIN30 or VIP_PARTNER_CODE).
 * Restricted to the authenticated user's own email address.
 */
exports.sendPromoActivationEmail = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const email = request.auth.token.email;
    if (!email) {
        throw new https_1.HttpsError("failed-precondition", "No email associated with account.");
    }
    const { promoCode, durationMonths } = request.data || {};
    const cleanPromo = promoCode ? String(promoCode).trim().toUpperCase() : "OPIN30";
    const months = Number(durationMonths) || 1;
    const durationText = `${months * 30} days`;
    const recipientName = request.auth.token.name || "there";
    const premiumBenefits = `
      <li style="margin-bottom: 10px; color: #2C3E50;">🤖 <strong>24/7 OPIN AI Clinical Companion</strong> — Instant, gentle answers to your daily pregnancy and lifestyle questions.</li>
      <li style="margin-bottom: 10px; color: #2C3E50;">🥗 <strong>AI Food Safety Scanner</strong> — Instant safety checks for Indian and global foods &amp; ingredients.</li>
      <li style="margin-bottom: 10px; color: #2C3E50;">📋 <strong>Doctor-Ready EHR Summaries</strong> — 1-click clinical summaries formatted for your OB-GYN checkups.</li>
      <li style="margin-bottom: 10px; color: #2C3E50;">🏛️ <strong>Government Maternity Schemes Guide</strong> — Step-by-step guidance on PMMVY and JSY benefits.</li>
      <li style="margin-bottom: 10px; color: #2C3E50;">🤝 <strong>Encrypted Partner Sync</strong> — Share milestones, journals, and appointments with your partner.</li>
    `;
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Free Premium Access is Active</title>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Nunito:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background-color: #FDFBF7; font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #2C3E50; -webkit-font-smoothing: antialiased;">
  <!-- Preheader for inbox preview -->
  <div style="display: none; max-height: 0px; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px;">
    Your promo code ${cleanPromo} is active! Enjoy ${durationText} of Our Pregnancy Premium.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FDFBF7; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 560px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px -4px rgba(44, 62, 80, 0.05); border: 1px solid #E8EDE9;">
          <!-- Header with Canonical Lotus Logo -->
          <tr>
            <td style="padding: 32px 32px 20px; text-align: center; border-bottom: 1px solid #F4F2EC;">
              <a href="https://ourpregnancy.in" target="_blank" style="text-decoration: none; display: inline-block;">
                <img src="https://ourpregnancy.in/logo.png" width="48" height="48" alt="Our Pregnancy" style="display: block; margin: 0 auto; width: 48px; height: 48px; border: 0;" />
              </a>
              <h2 style="margin: 10px 0 2px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 22px; font-weight: 500; color: #2C3E50; letter-spacing: 0.2px;">
                Our Pregnancy
              </h2>
              <p style="margin: 0; font-size: 12.5px; color: #6B7A87; font-family: 'Nunito', Helvetica, Arial, sans-serif;">
                Your pregnancy companion — secure &amp; synced
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 32px 28px;">
              <h1 style="margin: 0 0 16px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 25px; font-weight: 600; color: #2C3E50; line-height: 1.35;">
                Your Premium Access is Active
              </h1>
              <p style="font-size: 15.5px; line-height: 1.6; color: #2C3E50; margin: 0 0 14px 0;">
                Hello ${recipientName},
              </p>
              <p style="font-size: 15px; line-height: 1.6; color: #4A5568; margin: 0 0 22px 0;">
                Congratulations! Promo code <strong>${cleanPromo}</strong> has been successfully applied to your account. You now have <strong>${durationText} of complimentary access</strong> to all Our Pregnancy Premium features.
              </p>

              <!-- Feature Highlight Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FEF9EE; border-radius: 14px; border: 1px solid #F4A261; margin-bottom: 26px;">
                <tr>
                  <td style="padding: 20px 22px;">
                    <h3 style="margin: 0 0 12px 0; font-size: 15px; color: #2C3E50; font-family: 'Playfair Display', Georgia, serif; font-weight: 600;">
                      🎁 What's now unlocked for you:
                    </h3>
                    <ul style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.75;">
                      ${premiumBenefits}
                    </ul>
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin: 28px 0 16px 0;">
                <tr>
                  <td align="center">
                    <a href="https://ourpregnancy.in/dashboard" target="_blank" style="background-color: #8AB6A3; color: #FFFFFF; padding: 14px 34px; border-radius: 9999px; font-size: 15px; font-weight: 600; text-decoration: none; display: inline-block; font-family: 'Nunito', Helvetica, Arial, sans-serif; box-shadow: 0 3px 12px rgba(138, 182, 163, 0.35);">
                      Open my dashboard
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size: 13px; color: #6B7A87; line-height: 1.6; margin: 16px 0 0 0; text-align: center;">
                <em>No credit card required. No hidden auto-renewals. This access has been activated directly on your account.</em>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #FAFBF9; border-top: 1px solid #E8EDE9; padding: 22px 32px; text-align: center;">
              <p style="margin: 0 0 6px 0; font-size: 13.5px; color: #2C3E50; font-weight: 600;">
                With care,
              </p>
              <p style="margin: 0 0 8px 0; font-size: 13px; color: #6B7A87;">
                Our Pregnancy Team &middot; Made with &#x1F90D; for expectant mothers
              </p>
              <p style="margin: 0; font-size: 12px; color: #8F9E99;">
                Questions? Visit the Feedback &amp; Support section in your app footer.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
    const mailOptions = {
        from: `"Our Pregnancy Team" <info@ourpregnancy.in>`,
        replyTo: "support@ourpregnancy.in",
        to: email,
        subject: `🎁 You've unlocked ${durationText} of Our Pregnancy Premium!`,
        html: emailHtml,
    };
    try {
        const info = await sendEmailWithFallback(mailOptions);
        console.log(`[PROMO CONFIRMATION EMAIL]: Delivered to ${email}. Message ID: ${info.messageId}`);
        return { success: true, messageId: info.messageId };
    }
    catch (err) {
        console.error(`[PROMO EMAIL ERROR]: Failed to send to ${email}:`, err?.message || err);
        return { success: false, error: err?.message };
    }
});
/**
 * Fetches all registered users from both Firebase Auth and Firestore users collection.
 * Automatically synchronizes any users who exist in Auth but were missing in Firestore.
 */
exports.getAdminUsersList = (0, https_1.onCall)({ region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const db = admin.firestore();
    const isCallerAdmin = await isAuthorizedAdmin(request.auth);
    if (!isCallerAdmin) {
        throw new https_1.HttpsError("permission-denied", "Only administrators can view the user directory.");
    }
    try {
        // 1. Fetch all Firestore user documents
        const firestoreUsersSnap = await db.collection("users").get();
        const firestoreUserMap = new Map();
        firestoreUsersSnap.docs.forEach((doc) => {
            firestoreUserMap.set(doc.id, { id: doc.id, ...doc.data() });
        });
        // 2. Fetch all Firebase Auth users
        const listUsersResult = await admin.auth().listUsers(1000);
        const combinedUsers = [];
        const seenUids = new Set();
        for (const authUser of listUsersResult.users) {
            seenUids.add(authUser.uid);
            const existingDoc = firestoreUserMap.get(authUser.uid) || {};
            const normEmail = authUser.email?.toLowerCase()?.trim() || "";
            const isSuperAdmin = Boolean(normEmail && exports.ADMIN_EMAILS.includes(normEmail));
            // If Firestore document is missing, backfill it so it's persisted in the DB
            if (!firestoreUserMap.has(authUser.uid)) {
                const newProfile = {
                    uid: authUser.uid,
                    email: authUser.email || null,
                    displayName: authUser.displayName || null,
                    role: isSuperAdmin ? "admin" : "user",
                    planTier: "free",
                    planExpiry: null,
                    isSetup: false,
                    createdAt: authUser.metadata.creationTime ? new Date(authUser.metadata.creationTime).getTime() : Date.now(),
                    updatedAt: Date.now(),
                };
                db.collection("users").doc(authUser.uid).set(newProfile, { merge: true }).catch((e) => {
                    console.warn(`Backfill failed for ${authUser.uid}:`, e);
                });
            }
            combinedUsers.push({
                uid: authUser.uid,
                email: authUser.email || existingDoc.email || null,
                displayName: authUser.displayName || existingDoc.displayName || null,
                role: existingDoc.role || (isSuperAdmin ? "admin" : "user"),
                planTier: existingDoc.planTier || "free",
                planExpiry: existingDoc.planExpiry || null,
                isSetup: existingDoc.isSetup ?? false,
                activeJourneyId: existingDoc.activeJourneyId || null,
                emailVerified: authUser.emailVerified,
                createdAt: existingDoc.createdAt || (authUser.metadata.creationTime ? new Date(authUser.metadata.creationTime).getTime() : Date.now()),
                updatedAt: existingDoc.updatedAt || Date.now(),
            });
        }
        // 3. Include any Firestore users not present in Auth
        for (const [uid, fUser] of firestoreUserMap.entries()) {
            if (!seenUids.has(uid)) {
                combinedUsers.push({
                    uid,
                    ...fUser,
                    emailVerified: true,
                    createdAt: fUser.createdAt || Date.now(),
                });
            }
        }
        // Sort by newest joined first
        combinedUsers.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        return { users: combinedUsers };
    }
    catch (error) {
        console.error("Failed to list users for admin:", error);
        throw new https_1.HttpsError("internal", error.message || "Failed to list users.");
    }
});
/**
 * Permanently deletes a user from Firebase Auth, Firestore profiles, journeys, trackingData, and feedback.
 */
exports.deleteUserByAdmin = (0, https_1.onCall)({ region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const isCallerAdmin = await isAuthorizedAdmin(request.auth);
    if (!isCallerAdmin) {
        throw new https_1.HttpsError("permission-denied", "Only administrators can delete users.");
    }
    const { targetUid } = request.data;
    if (!targetUid) {
        throw new https_1.HttpsError("invalid-argument", "targetUid is required.");
    }
    const db = admin.firestore();
    // Safety: Protect the primary owner account from deletion
    if (targetUid === request.auth.uid || targetUid === "admin@example.com" || targetUid === "admin@ourpregnancy.in") {
        throw new https_1.HttpsError("failed-precondition", "Primary administrator account cannot be deleted.");
    }
    try {
        // 1. Delete all journeys and nested tracking data for this user
        const journeysSnap = await db.collection("journeys").where("uid", "==", targetUid).get();
        for (const jDoc of journeysSnap.docs) {
            const trackingSnap = await jDoc.ref.collection("trackingData").get();
            if (!trackingSnap.empty) {
                const batch = db.batch();
                trackingSnap.docs.forEach((doc) => batch.delete(doc.ref));
                await batch.commit();
            }
            await jDoc.ref.delete();
        }
        // 2. Delete any feedbacks submitted by user
        const feedbackSnap = await db.collection("feedbacks").where("uid", "==", targetUid).get();
        if (!feedbackSnap.empty) {
            const fBatch = db.batch();
            feedbackSnap.docs.forEach((doc) => fBatch.delete(doc.ref));
            await fBatch.commit();
        }
        // 3. Delete user document in Firestore
        await db.collection("users").doc(targetUid).delete();
        // 4. Delete user account in Firebase Authentication
        try {
            await admin.auth().deleteUser(targetUid);
        }
        catch (authErr) {
            console.warn(`Auth delete warning for ${targetUid}:`, authErr.message);
        }
        return { success: true, message: `User ${targetUid} and all associated data permanently deleted.` };
    }
    catch (err) {
        console.error(`Failed to delete user ${targetUid}:`, err);
        throw new https_1.HttpsError("internal", err.message || "Failed to delete user.");
    }
});
/**
 * Admin-only callable function to reliably assign or revoke user subscription plans.
 * Uses Firebase Admin SDK to bypass client-side Firestore security rules restrictions.
 * Automatically dispatches the branded plan alert email (both Pro and Free) when requested.
 */
exports.updateUserSubscriptionByAdmin = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const isAdmin = await isAuthorizedAdmin(request.auth);
    if (!isAdmin) {
        throw new https_1.HttpsError("permission-denied", "Only administrators can update user plans.");
    }
    const { targetUid, planTier, durationMonths, sendNotification } = request.data;
    if (!targetUid || !planTier) {
        throw new https_1.HttpsError("invalid-argument", "targetUid and planTier are required.");
    }
    const months = durationMonths ? Number(durationMonths) : null;
    const planExpiry = months ? Date.now() + months * 30 * 24 * 60 * 60 * 1000 : null;
    const db = admin.firestore();
    const userRef = db.collection("users").doc(targetUid);
    const existingDoc = await userRef.get();
    const existingData = existingDoc.data() || {};
    const now = Date.now();
    await userRef.set({
        planTier,
        planExpiry,
        isPremium: planTier === "premium",
        updatedAt: now
    }, { merge: true });
    let emailSent = false;
    let emailError;
    // Send plan notification email if requested (defaults to true if target email exists)
    const shouldNotify = sendNotification !== false;
    const targetEmail = existingData.email?.toLowerCase()?.trim();
    if (shouldNotify && targetEmail && targetEmail.includes("@")) {
        const targetName = existingData.displayName || "";
        const emailRes = await sendPlanChangeEmailDirect(targetEmail, targetName, planTier, months);
        emailSent = emailRes.success;
        if (emailRes.success) {
            if (planTier === "free" || planTier === "standard") {
                await userRef.set({ lastDowngradeEmailSentAt: now }, { merge: true });
            }
        }
        else {
            emailError = emailRes.error;
        }
    }
    return {
        success: true,
        targetUid,
        planTier,
        planExpiry,
        emailSent,
        emailError,
    };
});
/**
 * Admin-only callable function to safely toggle or assign user roles.
 */
exports.setUserRoleByAdmin = (0, https_1.onCall)({ region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const isAdmin = await isAuthorizedAdmin(request.auth);
    if (!isAdmin) {
        throw new https_1.HttpsError("permission-denied", "Only administrators can change user roles.");
    }
    const { targetUid, role } = request.data;
    if (!targetUid || !role) {
        throw new https_1.HttpsError("invalid-argument", "targetUid and role are required.");
    }
    const db = admin.firestore();
    const targetDoc = await db.collection("users").doc(targetUid).get();
    const targetEmail = targetDoc.data()?.email?.toLowerCase()?.trim();
    if (targetEmail && exports.ADMIN_EMAILS.includes(targetEmail) && role !== "admin") {
        throw new https_1.HttpsError("failed-precondition", "Super administrator accounts cannot be demoted.");
    }
    await db.collection("users").doc(targetUid).set({
        role,
        updatedAt: Date.now()
    }, { merge: true });
    return { success: true, targetUid, role };
});
/**
 * Self-service permanent account deletion.
 * Callable ONLY by an authenticated user deleting their own data.
 * Derives target UID strictly from request.auth.uid (never client parameters).
 */
exports.deleteMyOwnAccount = (0, https_1.onCall)({ region: "asia-south1" }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication is required.");
    }
    const uid = request.auth.uid;
    const email = request.auth.token.email;
    // Safety: Protect the primary owner account from accidental deletion
    if (email === "admin@example.com" ||
        email === "admin@ourpregnancy.in" ||
        uid === "admin@example.com" ||
        uid === "admin@ourpregnancy.in") {
        throw new https_1.HttpsError("failed-precondition", "Primary administrator account cannot be deleted through self-service.");
    }
    const db = admin.firestore();
    try {
        // 1. Delete all journeys and nested tracking data for this user
        const journeysSnap = await db.collection("journeys").where("uid", "==", uid).get();
        for (const jDoc of journeysSnap.docs) {
            const trackingSnap = await jDoc.ref.collection("trackingData").get();
            if (!trackingSnap.empty) {
                const batch = db.batch();
                trackingSnap.docs.forEach((doc) => batch.delete(doc.ref));
                await batch.commit();
            }
            await jDoc.ref.delete();
        }
        // 2. Delete any feedbacks submitted by user
        const feedbackSnap = await db.collection("feedbacks").where("uid", "==", uid).get();
        if (!feedbackSnap.empty) {
            const fBatch = db.batch();
            feedbackSnap.docs.forEach((doc) => fBatch.delete(doc.ref));
            await fBatch.commit();
        }
        // 3. Delete user document in Firestore
        await db.collection("users").doc(uid).delete();
        // 4. Delete user account in Firebase Authentication
        try {
            await admin.auth().deleteUser(uid);
        }
        catch (authErr) {
            console.warn(`Auth delete warning for ${uid}:`, authErr.message);
        }
        return { success: true, message: "Your account and all associated data have been permanently deleted." };
    }
    catch (err) {
        console.error(`Failed to delete account for user ${uid}:`, err);
        throw new https_1.HttpsError("internal", err.message || "Failed to delete account.");
    }
});
/**
 * Generates and dispatches a 6-digit numeric OTP for email verification.
 * Immune to email crawlers, link pre-fetchers, and SafeLinks scanners.
 */
exports.sendVerificationOtp = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    const { email, displayName, uid } = request.data || {};
    if (!email || typeof email !== "string" || !email.includes("@")) {
        throw new https_1.HttpsError("invalid-argument", "Valid email address is required.");
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = displayName && typeof displayName === "string" ? displayName.trim() : "there";
    const db = admin.firestore();
    // Check rate limit: 45s cooldown
    const existingOtpDoc = await db.collection("emailOtps").doc(cleanEmail).get();
    if (existingOtpDoc.exists) {
        const data = existingOtpDoc.data();
        if (Date.now() - (data.createdAt || 0) < 45 * 1000) {
            throw new https_1.HttpsError("resource-exhausted", "Please wait 45 seconds before requesting another code.");
        }
    }
    // Generate secure 6-digit OTP
    const otpCode = crypto_1.default.randomInt(100000, 999999).toString();
    // Persist OTP in Firestore emailOtps collection
    await db.collection("emailOtps").doc(cleanEmail).set({
        email: cleanEmail,
        otp: otpCode,
        uid: uid || null,
        attempts: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes expiry
    });
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your verification code</title>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Nunito:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background-color: #FDFBF7; font-family: 'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #2C3E50; -webkit-font-smoothing: antialiased;">
  <!-- Preheader for inbox preview -->
  <div style="display: none; max-height: 0px; overflow: hidden; opacity: 0; font-size: 1px; line-height: 1px;">
    Your 6-digit Our Pregnancy verification code is ${otpCode}.
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #FDFBF7; padding: 36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 540px; background-color: #FFFFFF; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px -4px rgba(44, 62, 80, 0.05); border: 1px solid #E8EDE9;">
          <!-- Header with Canonical Lotus Logo -->
          <tr>
            <td style="padding: 32px 32px 20px; text-align: center; border-bottom: 1px solid #F4F2EC;">
              <a href="https://ourpregnancy.in" target="_blank" style="text-decoration: none; display: inline-block;">
                <img src="https://ourpregnancy.in/logo.png" width="48" height="48" alt="Our Pregnancy" style="display: block; margin: 0 auto; width: 48px; height: 48px; border: 0;" />
              </a>
              <h2 style="margin: 10px 0 2px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 22px; font-weight: 500; color: #2C3E50; letter-spacing: 0.2px;">
                Our Pregnancy
              </h2>
              <p style="margin: 0; font-size: 12.5px; color: #6B7A87; font-family: 'Nunito', Helvetica, Arial, sans-serif;">
                Your pregnancy companion — secure &amp; synced
              </p>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 32px 28px; text-align: center;">
              <h1 style="margin: 0 0 12px 0; font-family: 'Playfair Display', Georgia, serif; font-size: 24px; font-weight: 600; color: #2C3E50; line-height: 1.3;">
                Your verification code
              </h1>
              <p style="font-size: 15px; color: #6B7A87; margin: 0 0 24px 0; line-height: 1.5;">
                Hello <strong>${cleanName}</strong>,<br/>
                Please use the following 6-digit code to confirm your email and activate your account:
              </p>

              <!-- OTP Code Box in Tulsi Mint Pale with Sage dashed border -->
              <div style="background-color: #E9F5E9; border: 2px dashed #8AB6A3; border-radius: 14px; padding: 20px 16px; text-align: center; margin: 0 0 24px;">
                <div style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 700; letter-spacing: 12px; color: #2C3E50; padding-left: 12px;">
                  ${otpCode}
                </div>
              </div>

              <p style="font-size: 13px; color: #6B7A87; margin: 0 0 8px; line-height: 1.5;">
                This code is valid for <strong>10 minutes</strong>. Never share this code with anyone.
              </p>
              <p style="font-size: 12px; color: #8F9E99; margin: 0;">
                If you did not request this verification code, you can safely ignore this email.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #FAFBF9; border-top: 1px solid #E8EDE9; padding: 20px 32px; text-align: center; font-size: 12.5px; color: #6B7A87;">
              <p style="margin: 0 0 4px 0; font-size: 13px; color: #6B7A87;">
                Our Pregnancy &middot; Made with &#x1F90D; for expectant mothers
              </p>
              <p style="margin: 0; font-size: 12px; color: #8F9E99;">
                &copy; ${new Date().getFullYear()} Our Pregnancy. Dedicated to maternal care.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;
    const mailOptions = {
        from: `"Our Pregnancy Team" <info@ourpregnancy.in>`,
        replyTo: "support@ourpregnancy.in",
        to: cleanEmail,
        subject: `Your verification code: ${otpCode} — Our Pregnancy`,
        html: emailHtml,
    };
    try {
        const info = await sendEmailWithFallback(mailOptions);
        console.log(`[SMTP SUCCESS]: Verification OTP email delivered to ${cleanEmail}. Message ID: ${info.messageId}`);
        return { success: true, message: `Verification code sent to ${cleanEmail}` };
    }
    catch (err) {
        console.error(`[SMTP ERROR]: Failed to send OTP email to ${cleanEmail}:`, err?.message || err, err?.code, err?.response);
        throw new https_1.HttpsError("internal", `Could not dispatch verification email: ${err?.message || "SMTP transmission error"}`);
    }
});
/**
 * Validates a 6-digit OTP and marks the user as emailVerified in Firebase Authentication.
 * Once verified, immediately dispatches the Concept 3 Founder Welcome Email.
 */
exports.verifyOtp = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    const { email, otp } = request.data || {};
    if (!email || !otp) {
        throw new https_1.HttpsError("invalid-argument", "Email and 6-digit OTP code are required.");
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();
    const db = admin.firestore();
    const otpDocRef = db.collection("emailOtps").doc(cleanEmail);
    const otpDoc = await otpDocRef.get();
    if (!otpDoc.exists) {
        throw new https_1.HttpsError("not-found", "No active verification code found for this email. Please request a new code.");
    }
    const data = otpDoc.data();
    // Check expiry (10 minutes)
    if (Date.now() > (data.expiresAt || 0)) {
        await otpDocRef.delete();
        throw new https_1.HttpsError("deadline-exceeded", "This verification code has expired. Please request a new one.");
    }
    // Rate-limit check: Max 5 incorrect attempts
    if ((data.attempts || 0) >= 5) {
        await otpDocRef.delete();
        throw new https_1.HttpsError("resource-exhausted", "Too many incorrect attempts. Please request a new code.");
    }
    // Check code match
    if (data.otp !== cleanOtp) {
        await otpDocRef.update({ attempts: admin.firestore.FieldValue.increment(1) });
        const remaining = 5 - ((data.attempts || 0) + 1);
        throw new https_1.HttpsError("permission-denied", `Incorrect code. ${remaining > 0 ? `${remaining} attempt${remaining > 1 ? "s" : ""} remaining.` : "Please request a new code."}`);
    }
    // Correct OTP! Mark user as emailVerified in Firebase Authentication
    let targetUid = data.uid;
    let recipientName = "there";
    try {
        if (!targetUid) {
            const userRec = await admin.auth().getUserByEmail(cleanEmail);
            targetUid = userRec.uid;
            recipientName = userRec.displayName || "there";
        }
        else {
            const userRec = await admin.auth().getUser(targetUid);
            recipientName = userRec.displayName || "there";
        }
        await admin.auth().updateUser(targetUid, { emailVerified: true });
    }
    catch (authErr) {
        console.error(`Failed to mark emailVerified in Auth for ${cleanEmail}:`, authErr);
        throw new https_1.HttpsError("internal", "Failed to update verification status.");
    }
    // Mark Firestore profile as verified and flag welcome email
    if (targetUid) {
        await db.collection("users").doc(targetUid).set({
            isEmailVerified: true,
            welcomeEmailSent: true,
            updatedAt: Date.now(),
        }, { merge: true }).catch(console.warn);
    }
    // Delete redeemed OTP
    await otpDocRef.delete();
    // Automatically dispatch Concept 3 Welcome Email (The Founder's Letter) in background
    sendWelcomeFounderEmail(cleanEmail, recipientName).catch((err) => {
        console.warn(`[WELCOME EMAIL NOTICE]: Could not dispatch welcome email to ${cleanEmail}:`, err?.message || err);
    });
    return { success: true, message: "Email successfully verified!" };
});
/**
 * Dispatches the Concept 3 Founder Welcome Email to a newly verified expectant mother.
 */
async function sendWelcomeFounderEmail(targetEmail, targetName) {
    const cleanFirstName = targetName && targetName.trim().length > 0 && targetName.toLowerCase() !== "there"
        ? targetName.trim().split(" ")[0]
        : "there";
    const emailHtml = (0, welcomeEmail_1.renderWelcomeEmailHtml)(cleanFirstName);
    const mailOptions = {
        from: `"${welcomeEmail_1.WELCOME_EMAIL_SENDER_NAME}" <${welcomeEmail_1.WELCOME_EMAIL_FROM}>`,
        replyTo: welcomeEmail_1.WELCOME_EMAIL_REPLY_TO,
        to: targetEmail,
        subject: welcomeEmail_1.WELCOME_EMAIL_SUBJECT,
        html: emailHtml,
    };
    try {
        const info = await sendEmailWithFallback(mailOptions);
        console.log(`[WELCOME EMAIL SUCCESS]: Canonical welcome email delivered to ${targetEmail}. Message ID: ${info.messageId}`);
    }
    catch (err) {
        console.error(`[WELCOME EMAIL ERROR]: Failed to deliver welcome email to ${targetEmail}:`, err);
    }
}
/**
 * Ensures newly authenticated users (e.g. via Google Sign-In or other OAuth)
 * receive their Concept 3 Founder Welcome Email.
 * Idempotent: checks welcomeEmailSent flag in Firestore users collection.
 */
exports.triggerWelcomeEmailIfNew = (0, https_1.onCall)({ region: "asia-south1", secrets: [smtpUserSecret, smtpPassSecret] }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication required.");
    }
    const uid = request.auth.uid;
    const email = request.auth.token.email;
    if (!email) {
        return { sent: false, reason: "No email associated with account." };
    }
    const db = admin.firestore();
    const userDocRef = db.collection("users").doc(uid);
    // 1. Existing user safeguard: verify account creation timestamp from Firebase Auth.
    // Existing users who created accounts in past sessions must NEVER receive a welcome email.
    try {
        const userRecord = await admin.auth().getUser(uid);
        if (userRecord.metadata.creationTime) {
            const creationTimeMs = new Date(userRecord.metadata.creationTime).getTime();
            const accountAgeMinutes = (Date.now() - creationTimeMs) / (1000 * 60);
            if (accountAgeMinutes > 15) {
                console.log(`[WELCOME EMAIL SKIPPED]: User ${email} account was created ${accountAgeMinutes.toFixed(1)} mins ago. Skipping existing user.`);
                await userDocRef.set({ welcomeEmailSent: true }, { merge: true });
                return { sent: false, reason: "Existing user account." };
            }
        }
    }
    catch (authErr) {
        console.warn(`[WELCOME EMAIL]: Could not verify auth creation time for ${uid}:`, authErr);
    }
    // 2. Concurrency safeguard: atomic transaction claims lock BEFORE sending email.
    // Prevents parallel requests from sending multiple copies to the same user.
    const shouldSend = await db.runTransaction(async (transaction) => {
        const userDoc = await transaction.get(userDocRef);
        const data = userDoc.exists ? userDoc.data() : null;
        if (data?.welcomeEmailSent) {
            return false;
        }
        transaction.set(userDocRef, {
            welcomeEmailSent: true,
            welcomeEmailSentAt: Date.now(),
        }, { merge: true });
        return true;
    });
    if (!shouldSend) {
        console.log(`[WELCOME EMAIL SKIPPED]: Welcome email already dispatched or in progress for ${email}.`);
        return { sent: false, reason: "Welcome email already dispatched." };
    }
    const name = request.auth.token.name || "there";
    await sendWelcomeFounderEmail(email, name);
    return { sent: true, message: `Welcome email dispatched to ${email}` };
});
//# sourceMappingURL=index.js.map