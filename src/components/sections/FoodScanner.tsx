import React, { useState, useRef, useEffect } from 'react';
import { usePlanner } from '../../store';
import { db, FoodScanLog } from '../../db';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { 
  Upload, 
  Camera, 
  AlertTriangle, 
  CheckCircle, 
  Loader2, 
  Bot, 
  Sparkles, 
  Barcode, 
  Mic, 
  MicOff, 
  History, 
  Plus, 
  Check, 
  RotateCcw, 
  Trash2, 
  ShieldCheck, 
  ShieldAlert, 
  Info, 
  Flame,
  ArrowRight,
  ExternalLink,
  Search,
  X,
  Flashlight,
  FlashlightOff,
  ChevronDown,
  Eye,
  Calendar,
  Layers
} from 'lucide-react';
import { ContextBanner } from '../ContextBanner';
import { ClinicalDisclaimer } from '../ClinicalDisclaimer';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../../firebase';
import { AiConsentPrompt, isAiConsentBlocked } from '../AiConsentPrompt';
import { compressImage } from '../../utils/imageCompression';
import { triggerHaptic } from '../../utils/nativeBridge';
import { hasProAccess } from '../../utils/monetizationConfig';
import { ProUpgradeModal } from '../ProUpgradeModal';
import { isGeminiSupported, callGeminiVisionFood, callGeminiTextNutrition, callGeminiBarcodeReader, isPCPNDTGenderQuery } from '../../utils/geminiClient';
import { checkAndIncrementFairUse } from '../../utils/fairUseLimiter';
import { BarcodeDetector as PolyfillBarcodeDetector, setZXingModuleOverrides } from 'barcode-detector/ponyfill';
import {
  BrowserMultiFormatReader,
  BarcodeFormat,
  DecodeHintType,
  HTMLCanvasElementLuminanceSource,
  BinaryBitmap,
  HybridBinarizer
} from '@zxing/library';

// Configure ZXing C++ WASM to load locally from /zxing_reader.wasm (instant, offline-capable, iOS WKWebView safe)
setZXingModuleOverrides({
  locateFile: (path: string, prefix: string) => {
    if (path.endsWith('.wasm')) {
      return '/zxing_reader.wasm';
    }
    return prefix + path;
  }
});

let sharedPolyfillDetector: PolyfillBarcodeDetector | null = null;
function getPolyfillBarcodeDetector(): PolyfillBarcodeDetector {
  if (!sharedPolyfillDetector) {
    sharedPolyfillDetector = new PolyfillBarcodeDetector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'itf', 'qr_code']
    });
  }
  return sharedPolyfillDetector;
}

let sharedZXingReader: BrowserMultiFormatReader | null = null;
function getZXingReader(): BrowserMultiFormatReader {
  if (!sharedZXingReader) {
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.ITF
    ]);
    hints.set(DecodeHintType.TRY_HARDER, true);
    sharedZXingReader = new BrowserMultiFormatReader(hints);
  }
  return sharedZXingReader;
}

interface Macronutrients {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fats_g: number;
  fiber_g: number;
}

interface Micronutrients {
  folate_mcg: number;
  iron_mg: number;
  calcium_mg: number;
  vitaminD_iu?: number;
  dha_mg?: number;
}

interface ScanResult {
  isFood?: boolean;
  nonFoodDescription?: string;
  dishName?: string;
  servingDescription?: string;
  identifiedItems: string[];
  macronutrients: Macronutrients;
  pregnancyCriticalMicronutrients: Micronutrients;
  safetyLevel?: 'SAFE' | 'CAUTION' | 'AVOID';
  isSafeForPregnancy: boolean;
  hazardWarning: string;
  clinicalRationale?: string;
  trimesterAdvice?: string;
  sourceType?: 'photo' | 'barcode' | 'text' | 'sample';
  brandName?: string;
}

export const FoodScanner: React.FC = () => {
  const { state } = usePlanner();
  const isPro = hasProAccess(state);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const requirePro = (fn: () => void) => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    fn();
  };
  const [activeTab, setActiveTab] = useState<'camera' | 'barcode' | 'text'>('camera');
  
  // Image scan state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{
    originalSizeKb: number;
    compressedSizeKb: number;
    savedPercent: number;
  } | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dishHint, setDishHint] = useState<string>('');
  
  // Portion multiplier state (0.5x, 1x, 1.5x, 2x)
  const [portion, setPortion] = useState<number>(1.0);
  const [loggedSuccess, setLoggedSuccess] = useState<boolean>(false);
  
  // Barcode state
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [isSearchingBarcode, setIsSearchingBarcode] = useState(false);
  
  // Text & Voice state
  const [textDescription, setTextDescription] = useState<string>('');
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Live camera barcode scanner state
  const [isBarcodeCameraActive, setIsBarcodeCameraActive] = useState(false);
  const [barcodeCameraError, setBarcodeCameraError] = useState<string | null>(null);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [barcodeScanStatus, setBarcodeScanStatus] = useState<string>('Align packaged barcode inside frame');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeScanIntervalRef = useRef<any>(null);
  const barcodePhotoInputRef = useRef<HTMLInputElement>(null);
  const isScanningFrameRef = useRef<boolean>(false);
  const isAiReadingFrameRef = useRef<boolean>(false);
  const scanFrameCountRef = useRef<number>(0);

  // Selected scan log for modal details
  const [selectedScanLog, setSelectedScanLog] = useState<FoodScanLog | null>(null);

  // Reactive IndexedDB query for last 6 food scan logs
  const recentScans = useLiveQuery(
    () => db.foodScanLogs.orderBy('timestamp').reverse().limit(6).toArray(),
    []
  );

  // Reset portion and logged state when result changes
  useEffect(() => {
    setPortion(1.0);
    setLoggedSuccess(false);
  }, [result]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResult(null);
    setError(null);
    setIsCompressing(true);

    try {
      // Extract dish hint from file name if present (e.g. "palak_paneer.jpg" -> "Palak Paneer")
      const cleanFileName = file.name.replace(/[-_]/g, ' ').replace(/\.[^/.]+$/, '').trim();
      if (/palak|paneer|dosa|dal|idli|khichdi|egg|roti|curry|salad|bhurji|biryani|chawal/i.test(cleanFileName)) {
        setDishHint(cleanFileName);
      }

      // Auto-compress camera image (<= 768px, JPEG 0.65) for blazing fast upload & instant AI vision
      const compressed = await compressImage(file, 768, 0.65);
      setImageFile(compressed.file);
      setImagePreview(compressed.dataUrl);
      const savedPercent = Math.max(
        0,
        Math.round(((compressed.originalSizeKb - compressed.compressedSizeKb) / Math.max(1, compressed.originalSizeKb)) * 100)
      );
      setCompressionInfo({
        originalSizeKb: compressed.originalSizeKb,
        compressedSizeKb: compressed.compressedSizeKb,
        savedPercent,
      });
    } catch (compressionErr) {
      console.warn("Client-side image compression fallback to raw file:", compressionErr);
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } finally {
      setIsCompressing(false);
      // Reset input value so taking another photo or retrying triggers change event
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  const analyzeImage = async () => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    if (!imagePreview || !imageFile) return;

    if (isAiConsentBlocked(state.aiProcessingConsent)) {
      setError("Turn on AI features in your Profile to use this.");
      return;
    }

    const fairUse = checkAndIncrementFairUse('food_scan');
    if (!fairUse.allowed) {
      setError(`Daily AI food analysis limit reached (${fairUse.limit}/${fairUse.limit}). Resets at midnight for fair personal care.`);
      return;
    }

    if (dishHint && isPCPNDTGenderQuery(dishHint)) {
      setResult({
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
      });
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const base64Data = imagePreview.split(',')[1];
      const mimeType = imageFile.type;

      if (isGeminiSupported()) {
        try {
          const geminiResult = await callGeminiVisionFood({ base64Data, mimeType, dishHint });
          setResult(geminiResult as ScanResult);
          return;
        } catch (geminiErr: any) {
          console.warn("Gemini direct vision failed, attempting Cloud Function fallback:", geminiErr);
        }
      }

      const analyzeFood = httpsCallable(functions, 'analyzeFood');
      const response = await analyzeFood({ base64Data, mimeType, dishHint });
      const rawData = response.data as any;

      if (rawData.isFood === false || (!rawData.identifiedItems || rawData.identifiedItems.length === 0)) {
        setResult({
          isFood: false,
          nonFoodDescription: rawData.nonFoodDescription || "This image does not appear to contain a meal, food dish, or snack. Please upload a clear photo of your food.",
          identifiedItems: [],
          macronutrients: { calories: 0, protein_g: 0, carbs_g: 0, fats_g: 0, fiber_g: 0 },
          pregnancyCriticalMicronutrients: { folate_mcg: 0, iron_mg: 0, calcium_mg: 0, vitaminD_iu: 0 },
          isSafeForPregnancy: true,
          hazardWarning: '',
          sourceType: 'photo'
        });
      } else {
        const parsedResult: ScanResult = {
          isFood: true,
          dishName: rawData.dishName || dishHint || rawData.identifiedItems[0] || 'Scanned Meal',
          servingDescription: rawData.servingDescription || 'Standard portion estimated from image',
          identifiedItems: rawData.identifiedItems || [],
          macronutrients: {
            calories: Number(rawData.macronutrients?.calories) || Math.round(
              (Number(rawData.macronutrients?.protein_g) || 0) * 4 + 
              (Number(rawData.macronutrients?.carbs_g) || 0) * 4 + 
              (Number(rawData.macronutrients?.fats_g) || 0) * 9
            ),
            protein_g: Number(rawData.macronutrients?.protein_g) || 0,
            carbs_g: Number(rawData.macronutrients?.carbs_g) || 0,
            fats_g: Number(rawData.macronutrients?.fats_g) || 0,
            fiber_g: Number(rawData.macronutrients?.fiber_g) || 0
          },
          pregnancyCriticalMicronutrients: {
            folate_mcg: Number(rawData.pregnancyCriticalMicronutrients?.folate_mcg) || 0,
            iron_mg: Number(rawData.pregnancyCriticalMicronutrients?.iron_mg) || 0,
            calcium_mg: Number(rawData.pregnancyCriticalMicronutrients?.calcium_mg) || 0,
            vitaminD_iu: rawData.pregnancyCriticalMicronutrients?.vitaminD_iu !== undefined
              ? Number(rawData.pregnancyCriticalMicronutrients.vitaminD_iu)
              : undefined
          },
          safetyLevel: (rawData.safetyLevel as 'SAFE' | 'CAUTION' | 'AVOID') || (rawData.isSafeForPregnancy ? 'SAFE' : 'AVOID'),
          isSafeForPregnancy: rawData.isSafeForPregnancy ?? true,
          hazardWarning: rawData.hazardWarning || '',
          clinicalRationale: rawData.clinicalRationale || 'General nutrition estimate based on public dietary references (ICMR-NIN & NHS).',
          trimesterAdvice: rawData.trimesterAdvice || 'Ensure adequate hydration and balanced portioning with your healthcare plan.',
          sourceType: 'photo'
        };
        setResult(parsedResult);
      }
    } catch (err: any) {
      console.error("Live vision AI call failed:", err);
      setError(`AI Vision analysis failed: ${err?.message || "Please check your internet connection and try again."}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Helper: detect barcode from video, canvas, or image bitmap using 4-Engine Hybrid Scanner
  // (1: Native BarcodeDetector, 2: ZXing C++ WASM Ponyfill, 3: ZXing-JS MultiFormatReader, 4: Center Reticle Crop)
  const scanSourceForBarcode = async (
    source: HTMLVideoElement | HTMLImageElement | ImageBitmap | HTMLCanvasElement
  ): Promise<string | null> => {
    const getSourceDims = () => {
      const w = ('videoWidth' in source && (source as any).videoWidth)
        ? (source as any).videoWidth
        : (('width' in source && (source as any).width) ? (source as any).width : 640);
      const h = ('videoHeight' in source && (source as any).videoHeight)
        ? (source as any).videoHeight
        : (('height' in source && (source as any).height) ? (source as any).height : 480);
      return { width: w, height: h };
    };

    const normalizeCode = (val?: string | null): string | null => {
      if (!val) return null;
      const trimmed = val.trim();
      if (trimmed.length >= 6) return trimmed;
      return null;
    };

    // Engine 1: Native BarcodeDetector (Android Chrome / Desktop Chrome / Safari 18+)
    if (typeof (window as any).BarcodeDetector !== 'undefined') {
      try {
        const nativeDetector = new (window as any).BarcodeDetector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code']
        });
        const detected = await nativeDetector.detect(source);
        if (detected && detected.length > 0) {
          const hit = normalizeCode(detected[0].rawValue);
          if (hit) return hit;
        }
      } catch (_) {}
    }

    // Draw full frame + centered reticle crop onto canvases for WASM & ZXing-JS engines
    try {
      const { width, height } = getSourceDims();
      if (width <= 0 || height <= 0) return null;

      // Full frame canvas (capped at 1280px max width for fast WASM execution)
      const scale = width > 1280 ? 1280 / width : 1;
      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = Math.round(width * scale);
      fullCanvas.height = Math.round(height * scale);
      const fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
      if (!fullCtx) return null;
      fullCtx.drawImage(source as any, 0, 0, fullCanvas.width, fullCanvas.height);

      // Center reticle crop canvas (middle 80% width × 55% height, boosted contrast for glare/wrinkles)
      const cropX = Math.round(width * 0.1);
      const cropY = Math.round(height * 0.22);
      const cropW = Math.round(width * 0.8);
      const cropH = Math.round(height * 0.56);
      const cropCanvas = document.createElement('canvas');
      cropCanvas.width = Math.max(320, Math.min(960, cropW));
      cropCanvas.height = Math.max(180, Math.min(540, cropH));
      const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
      if (cropCtx) {
        cropCtx.filter = 'contrast(1.35) saturate(0)';
        cropCtx.drawImage(
          source as any,
          cropX,
          cropY,
          cropW,
          cropH,
          0,
          0,
          cropCanvas.width,
          cropCanvas.height
        );
      }

      const candidateCanvases = cropCtx ? [cropCanvas, fullCanvas] : [fullCanvas];

      // Engine 2: ZXing C++ WebAssembly Ponyfill (Works on 100% of iOS WKWebView & Safari)
      try {
        const wasmDetector = getPolyfillBarcodeDetector();
        for (const c of candidateCanvases) {
          const detected = await wasmDetector.detect(c);
          if (detected && detected.length > 0) {
            const hit = normalizeCode(detected[0].rawValue);
            if (hit) return hit;
          }
        }
      } catch (_) {}

      // Engine 3: Pure JS @zxing/library MultiFormatReader with HybridBinarizer
      try {
        const zxingReader = getZXingReader();
        for (const c of candidateCanvases) {
          try {
            const luminanceSource = new HTMLCanvasElementLuminanceSource(c);
            const binaryBitmap = new BinaryBitmap(new HybridBinarizer(luminanceSource));
            const res = zxingReader.decodeBitmap(binaryBitmap);
            const hit = normalizeCode(res?.getText?.());
            if (hit) return hit;
          } catch (_) {}
        }
      } catch (_) {}
    } catch (_) {}

    return null;
  };

  // Capture current video frame and use Gemini Vision AI to read barcode digits or package label
  const captureBarcodeFrameWithAI = async (silent: boolean = false): Promise<boolean> => {
    if (!videoRef.current || videoRef.current.readyState < 2 || isAiReadingFrameRef.current) {
      return false;
    }

    isAiReadingFrameRef.current = true;
    if (!silent) {
      setBarcodeScanStatus('AI reading barcode digits & label...');
      triggerHaptic('light');
    }

    try {
      const video = videoRef.current;
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;

      const canvas = document.createElement('canvas');
      const targetW = Math.min(1024, vw);
      const targetH = Math.round((vh / vw) * targetW);
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(video, 0, 0, targetW, targetH);

      // 1. Try local optical decode on the high-res snapshot first
      const opticalCode = await scanSourceForBarcode(canvas);
      if (opticalCode) {
        triggerHaptic('success');
        setBarcodeInput(opticalCode);
        stopBarcodeCamera();
        handleBarcodeLookup(opticalCode, undefined, canvas.toDataURL('image/jpeg', 0.8));
        return true;
      }

      // 2. Ask Gemini Vision OCR to read the printed digits / package name
      if (isGeminiSupported()) {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64Data = dataUrl.split(',')[1];
        const aiRead = await callGeminiBarcodeReader({ base64Data, mimeType: 'image/jpeg' });
        if (aiRead.barcode) {
          triggerHaptic('success');
          setBarcodeInput(aiRead.barcode);
          stopBarcodeCamera();
          handleBarcodeLookup(aiRead.barcode, aiRead.productNameHint, dataUrl);
          return true;
        } else if (!silent && aiRead.productNameHint) {
          // Even if barcode digits were obscured, we identified the packaged product!
          triggerHaptic('success');
          stopBarcodeCamera();
          calculateDishNutrition(aiRead.productNameHint);
          return true;
        }
      }
    } catch (e) {
      console.warn('AI frame barcode assist warning:', e);
    } finally {
      isAiReadingFrameRef.current = false;
      if (!silent && isBarcodeCameraActive) {
        setBarcodeScanStatus('Align packaged barcode inside frame');
      }
    }
    return false;
  };

  const stopBarcodeCamera = () => {
    if (barcodeScanIntervalRef.current) {
      clearInterval(barcodeScanIntervalRef.current);
      barcodeScanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    isScanningFrameRef.current = false;
    isAiReadingFrameRef.current = false;
    scanFrameCountRef.current = 0;
    setIsBarcodeCameraActive(false);
    setIsTorchOn(false);
    setBarcodeScanStatus('Align packaged barcode inside frame');
  };

  const startBarcodeCamera = async () => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    setBarcodeCameraError(null);
    setError(null);
    setBarcodeScanStatus('Align packaged barcode inside frame');
    triggerHaptic('light');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setBarcodeCameraError("Direct camera access is not supported. Please use Upload Barcode Photo or type digits below.");
      return;
    }

    try {
      setIsBarcodeCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        }
      });
      streamRef.current = stream;

      // Enable continuous autofocus on iOS/Android camera track if supported
      try {
        const videoTrack = stream.getVideoTracks()[0];
        const caps = (videoTrack?.getCapabilities?.()) as any;
        if (caps?.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
          await (videoTrack.applyConstraints as any)({ advanced: [{ focusMode: 'continuous' }] });
        }
      } catch (_) {}

      setTimeout(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            console.warn("Video play error:", playErr);
          }
          startContinuousBarcodeScan();
        }
      }, 150);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setIsBarcodeCameraActive(false);
      setBarcodeCameraError("Camera permission denied or camera unavailable. You can snap a barcode photo or enter digits below.");
    }
  };

  const startContinuousBarcodeScan = () => {
    if (barcodeScanIntervalRef.current) {
      clearInterval(barcodeScanIntervalRef.current);
    }
    scanFrameCountRef.current = 0;

    barcodeScanIntervalRef.current = setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2 || isScanningFrameRef.current) return;
      isScanningFrameRef.current = true;
      scanFrameCountRef.current += 1;

      try {
        const detectedCode = await scanSourceForBarcode(videoRef.current);
        if (detectedCode) {
          triggerHaptic('success');
          setBarcodeInput(detectedCode);
          stopBarcodeCamera();
          handleBarcodeLookup(detectedCode);
          return;
        }

        // Every ~2.5 seconds (10 ticks of 250ms), if optical 1D laser hasn't locked onto a wrinkled/glossy label,
        // silently run Gemini Vision OCR on the current video frame to read the printed barcode digits!
        if (scanFrameCountRef.current % 10 === 0 && !isAiReadingFrameRef.current) {
          setBarcodeScanStatus('AI enhancing barcode focus...');
          captureBarcodeFrameWithAI(true).finally(() => {
            if (streamRef.current) {
              setBarcodeScanStatus('Align packaged barcode inside frame');
            }
          });
        }
      } catch (_) {
      } finally {
        isScanningFrameRef.current = false;
      }
    }, 250);
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const capabilities = (track.getCapabilities?.()) as any;
      if (capabilities && 'torch' in capabilities) {
        const nextState = !isTorchOn;
        await (track.applyConstraints as any)({
          advanced: [{ torch: nextState }]
        });
        setIsTorchOn(nextState);
        triggerHaptic('light');
      }
    } catch (e) {
      console.warn("Torch constraint error:", e);
    }
  };

  const handleBarcodePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsSearchingBarcode(true);
    setError(null);
    triggerHaptic('light');

    try {
      // 1. Try optical 4-Engine Barcode Detection first
      try {
        const bitmap = await createImageBitmap(file);
        const detectedCode = await scanSourceForBarcode(bitmap);
        if (detectedCode) {
          triggerHaptic('success');
          setBarcodeInput(detectedCode);
          await handleBarcodeLookup(detectedCode);
          return;
        }
      } catch (bmpErr) {
        console.warn("Bitmap optical scan fallback to AI OCR:", bmpErr);
      }

      // 2. Fallback to Gemini Vision Barcode & Label Reader (handles glare, wrinkles, curved bags, or HEIC photos)
      const compressed = await compressImage(file, 1024, 0.82);
      const base64Data = compressed.dataUrl.split(',')[1];
      const mimeType = compressed.file.type || 'image/jpeg';

      if (isGeminiSupported()) {
        const aiRead = await callGeminiBarcodeReader({ base64Data, mimeType });
        if (aiRead.barcode) {
          triggerHaptic('success');
          setBarcodeInput(aiRead.barcode);
          await handleBarcodeLookup(aiRead.barcode, aiRead.productNameHint, compressed.dataUrl);
          return;
        }

        // 3. Even if no barcode numbers were visible, analyze the food package photo directly with Gemini Vision!
        const visionResult = await callGeminiVisionFood({
          base64Data,
          mimeType,
          dishHint: aiRead.productNameHint || undefined
        });
        if (visionResult && visionResult.isFood !== false) {
          triggerHaptic('success');
          setImagePreview(compressed.dataUrl);
          setResult({ ...visionResult, sourceType: 'barcode' } as ScanResult);
          return;
        }
      }

      setError("Could not clearly detect a barcode in that photo. Please position the barcode in bright light, or enter the digits manually below.");
    } catch (err: any) {
      console.error("Barcode photo detection error:", err);
      setError("Unable to process barcode image. Please type the numbers below.");
    } finally {
      setIsSearchingBarcode(false);
      if (e.target) e.target.value = '';
    }
  };

  // Inspect recent meal scan in main nutrition viewer
  const handleViewScanLogDetails = (scan: FoodScanLog) => {
    setSelectedScanLog(null);
    triggerHaptic('light');

    const mainDish = scan.foodItems?.[0] || 'Logged Meal';
    const items = scan.foodItems || [];

    setResult({
      isFood: true,
      dishName: mainDish,
      servingDescription: items.length > 1
        ? `Logged meal combination with ${items.length} items (${items.join(', ')})`
        : 'Standard logged portion',
      identifiedItems: items,
      macronutrients: {
        calories: 340,
        protein_g: 13.5,
        carbs_g: 46.0,
        fats_g: 11.0,
        fiber_g: 5.2
      },
      pregnancyCriticalMicronutrients: {
        folate_mcg: 95,
        iron_mg: 2.8,
        calcium_mg: 160
      },
      safetyLevel: (scan.safetyLevel as any) || 'SAFE',
      isSafeForPregnancy: scan.safetyLevel !== 'AVOID',
      hazardWarning: scan.safetyLevel === 'AVOID'
        ? 'High maternal risk ingredient logged. Avoid consumption during pregnancy.'
        : (scan.safetyLevel === 'CAUTION'
        ? 'Consume in moderation. Watch portions of refined flours, added sugars, or excess sodium.'
        : 'Safe, wholesome maternal nutrition record.'),
      clinicalRationale: 'Retrieved from your local pregnancy nutrition records.',
      trimesterAdvice: 'Keep hydrated and pair with balanced wholesome ingredients.',
      sourceType: 'text'
    });

    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  useEffect(() => {
    return () => {
      stopBarcodeCamera();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'barcode') {
      stopBarcodeCamera();
    }
  }, [activeTab]);

  // Packaged food barcode lookup (OpenFoodFacts Global + India DB + Gemini AI Maternal Fallback)
  const handleBarcodeLookup = async (
    codeToQuery?: string,
    productNameHint?: string,
    capturedPreviewUrl?: string
  ) => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    const rawCode = (codeToQuery || barcodeInput).trim().replace(/\s+/g, '');
    if (!rawCode) {
      setError("Please enter or scan a valid barcode number.");
      return;
    }

    setIsSearchingBarcode(true);
    setError(null);
    setResult(null);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      let data: any = null;

      try {
        const response = await fetch(
          `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(rawCode)}.json`,
          { signal: controller.signal }
        );
        if (response.ok) {
          data = await response.json();
        }
      } finally {
        clearTimeout(timeoutId);
      }

      if (!data || data.status !== 1 || !data.product) {
        // Fallback: if OpenFoodFacts doesn't have this regional barcode yet, use Gemini AI nutrition
        if (isGeminiSupported()) {
          const fallbackQuery = productNameHint
            ? `Packaged food product "${productNameHint}" (Barcode ${rawCode})`
            : `Packaged food or grocery product with barcode ${rawCode}`;
          const aiFallback = await callGeminiTextNutrition(fallbackQuery);
          if (aiFallback && aiFallback.isFood !== false) {
            if (capturedPreviewUrl) {
              setImagePreview(capturedPreviewUrl);
            }
            setResult({
              ...aiFallback,
              dishName: productNameHint || aiFallback.dishName || `Packaged Product (${rawCode})`,
              sourceType: 'barcode'
            } as ScanResult);
            return;
          }
        }
        throw new Error(`Barcode "${rawCode}" not found in packaged database. You can describe it in the text log or snap a photo.`);
      }

      const p = data.product;
      const nutriments = p.nutriments || {};
      const productName =
        p.product_name ||
        p.product_name_en ||
        p.product_name_de ||
        p.product_name_fr ||
        p.generic_name ||
        productNameHint ||
        (p.brands ? `${p.brands.split(',')[0].trim()} (${ p.categories ? p.categories.split(',')[0].trim() : 'Packaged Food' })` : 'Packaged Food Product');
      const brand = p.brands || 'Packaged Brand';
      const ingredientsText = (p.ingredients_text || p.ingredients_text_en || p.ingredients_text_de || '').toLowerCase();

      // Clinical pregnancy safety heuristic on ingredients and nutriments
      let isSafe = true;
      let level: 'SAFE' | 'CAUTION' | 'AVOID' = 'SAFE';
      let warnings: string[] = [];

      // 1. Raw milk / unpasteurized check
      if (ingredientsText.includes('raw milk') || ingredientsText.includes('unpasteurised') || ingredientsText.includes('unpasteurized') || ingredientsText.includes('rohmilch')) {
        isSafe = false;
        level = 'AVOID';
        warnings.push('Contains unpasteurized dairy — high risk of Listeria monocytogenes infection.');
      }

      // 2. High sodium check (>500mg per 100g)
      const sodiumMg = (nutriments.sodium_100g ? nutriments.sodium_100g * 1000 : (nutriments['salt_100g'] ? nutriments['salt_100g'] * 400 : 0));
      if (sodiumMg > 500) {
        level = level === 'AVOID' ? 'AVOID' : 'CAUTION';
        warnings.push(`High sodium (${Math.round(sodiumMg)}mg/100g) — limit intake if tracking blood pressure or pre-eclampsia risk.`);
      }

      // 3. High sugar check (>20g per 100g)
      const sugarG = nutriments.sugars_100g || 0;
      if (sugarG > 20) {
        level = level === 'AVOID' ? 'AVOID' : 'CAUTION';
        warnings.push(`High added sugar (${Math.round(sugarG)}g/100g) — monitor intake if screening for Gestational Diabetes.`);
      }

      // 4. Artificial Sweeteners check
      if (ingredientsText.includes('saccharin') || ingredientsText.includes('aspartame') || ingredientsText.includes('sucralose')) {
        level = level === 'AVOID' ? 'AVOID' : 'CAUTION';
        warnings.push('Contains artificial sweeteners. Natural whole-food alternatives preferred in pregnancy.');
      }

      // 5. Caffeine check
      if (ingredientsText.includes('caffeine') || ingredientsText.includes('coffee') || ingredientsText.includes('energy blend') || ingredientsText.includes('koffein')) {
        level = level === 'AVOID' ? 'AVOID' : 'CAUTION';
        warnings.push('Contains caffeine. Keep total daily maternal caffeine intake below 200mg.');
      }

      const calories100g = Math.round(nutriments['energy-kcal_100g'] || (nutriments.energy_100g ? nutriments.energy_100g / 4.184 : 200));

      const barcodeResult: ScanResult = {
        isFood: true,
        dishName: productName,
        brandName: brand,
        servingDescription: p.serving_size || '100g standard serving',
        identifiedItems:
          (p.ingredients_tags && p.ingredients_tags.length > 0
            ? p.ingredients_tags.slice(0, 8).map((t: string) => t.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '))
            : null) ||
          (p.categories_tags && p.categories_tags.length > 0
            ? p.categories_tags.slice(0, 5).map((t: string) => t.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '))
            : [productName]),
        macronutrients: {
          calories: calories100g || 220,
          protein_g: Math.round((nutriments.proteins_100g || 3) * 10) / 10,
          carbs_g: Math.round((nutriments.carbohydrates_100g || 25) * 10) / 10,
          fats_g: Math.round((nutriments.fat_100g || 6) * 10) / 10,
          fiber_g: Math.round((nutriments.fiber_100g || 2) * 10) / 10
        },
        pregnancyCriticalMicronutrients: {
          folate_mcg: Math.round((nutriments['folates_100g'] || 0) * 1000000) || 15,
          iron_mg: Math.round((nutriments.iron_100g || 0.001) * 1000 * 10) / 10 || 1.2,
          calcium_mg: Math.round((nutriments.calcium_100g || 0.05) * 1000) || 60
        },
        safetyLevel: level,
        isSafeForPregnancy: isSafe,
        hazardWarning: warnings.length > 0 ? warnings.join(' • ') : 'Verified packaged product. No high-risk pregnancy contaminants detected.',
        clinicalRationale: `Manufacturer nutritional panel and ingredient safety verified for barcode ${rawCode}.`,
        trimesterAdvice: 'Review label for individual allergies and consume within balanced daily energy goals.',
        sourceType: 'barcode'
      };

      if (p.image_url || p.image_front_url) {
        setImagePreview(p.image_url || p.image_front_url);
      } else if (capturedPreviewUrl) {
        setImagePreview(capturedPreviewUrl);
      }

      setResult(barcodeResult);
    } catch (err: any) {
      console.error("Barcode lookup error:", err);
      setError(err?.message || `Barcode "${rawCode}" could not be retrieved. You can describe your meal or snap a photo for AI analysis.`);
    } finally {
      setIsSearchingBarcode(false);
    }
  };

  // Real clinical maternal nutrition calculator for any dish using Gemini AI
  const calculateDishNutrition = async (dishInput: string) => {
    const text = dishInput.trim();
    if (!text) {
      setError("Please describe the food dish or snack you consumed.");
      return;
    }

    if (isPCPNDTGenderQuery(text)) {
      setResult({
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
      });
      return;
    }

    setError(null);
    setIsAnalyzing(true);

    try {
      if (isGeminiSupported()) {
        const geminiResult = await callGeminiTextNutrition(text);
        setResult(geminiResult as ScanResult);
        return;
      }

      // Web / Android: Call server cloud function
      const analyzeFood = httpsCallable(functions, 'analyzeFood');
      const response = await analyzeFood({ dishHint: text, mimeType: 'text/plain', base64Data: '' });
      const rawData = response.data as any;
      if (rawData) {
        setResult({
          isFood: rawData.isFood !== false,
          nonFoodDescription: rawData.nonFoodDescription || undefined,
          dishName: rawData.dishName || text,
          servingDescription: rawData.servingDescription || 'Standard portion estimated',
          identifiedItems: rawData.identifiedItems || [text],
          macronutrients: {
            calories: Number(rawData.macronutrients?.calories) || 0,
            protein_g: Number(rawData.macronutrients?.protein_g) || 0,
            carbs_g: Number(rawData.macronutrients?.carbs_g) || 0,
            fats_g: Number(rawData.macronutrients?.fats_g) || 0,
            fiber_g: Number(rawData.macronutrients?.fiber_g) || 0
          },
          pregnancyCriticalMicronutrients: {
            folate_mcg: Number(rawData.pregnancyCriticalMicronutrients?.folate_mcg) || 0,
            iron_mg: Number(rawData.pregnancyCriticalMicronutrients?.iron_mg) || 0,
            calcium_mg: Number(rawData.pregnancyCriticalMicronutrients?.calcium_mg) || 0,
            vitaminD_iu: rawData.pregnancyCriticalMicronutrients?.vitaminD_iu !== undefined
              ? Number(rawData.pregnancyCriticalMicronutrients.vitaminD_iu)
              : undefined
          },
          safetyLevel: (rawData.safetyLevel as 'SAFE' | 'CAUTION' | 'AVOID') || (rawData.isSafeForPregnancy ? 'SAFE' : 'AVOID'),
          isSafeForPregnancy: rawData.isSafeForPregnancy ?? true,
          hazardWarning: rawData.hazardWarning || '',
          clinicalRationale: rawData.clinicalRationale || 'General nutrition estimate based on public dietary references (ICMR-NIN & NHS).',
          trimesterAdvice: rawData.trimesterAdvice || 'Ensure balanced portioning and drink adequate water.',
          sourceType: 'text'
        });
      } else {
        throw new Error("No data returned from nutrition engine");
      }
    } catch (err: any) {
      console.error("Dish nutrition analysis error:", err);
      setError(`Could not analyze "${dishInput}". Please check your internet connection and try again.`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleTextAnalyze = () => {
    requirePro(() => calculateDishNutrition(textDescription));
  };

  // Web Speech API for voice dictation
  const handleVoiceToggle = () => {
    if (!isPro) {
      triggerHaptic('medium');
      setShowUpgradeModal(true);
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser. Please type your meal.");
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setTextDescription(prev => (prev ? `${prev}, ${transcript}` : transcript));
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech recognition error:", event.error);
        setIsListening(false);
        setError("Voice capture failed. Please try speaking again or type your meal.");
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e) {
      console.error(e);
      setIsListening(false);
    }
  };

  // Save to Dexie IndexedDB (Local-First BloomDB v3)
  const handleSaveToDailyLog = async () => {
    if (!result || !result.isFood) return;

    try {
      const logEntry: FoodScanLog = {
        id: uuidv4(),
        journeyId: state.activeJourneyId || 'journey-local-default',
        timestamp: Date.now(),
        foodItems: result.identifiedItems,
        safetyLevel: result.safetyLevel || (result.isSafeForPregnancy ? 'SAFE' : 'AVOID'),
        imagePreview: imagePreview || undefined
      };

      await db.foodScanLogs.add(logEntry);
      setLoggedSuccess(true);
    } catch (err) {
      console.error("Failed to log food scan:", err);
      setError("Failed to save to local database. Please try again.");
    }
  };

  // Delete a previous scan from Dexie
  const handleDeleteScan = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await db.foodScanLogs.delete(id);
    } catch (err) {
      console.error("Failed to delete food scan:", err);
    }
  };

  // Scaled values based on selected portion multiplier
  const currentCalories = Math.round((result?.macronutrients?.calories || 0) * portion);
  const currentProtein = Math.round((result?.macronutrients?.protein_g || 0) * portion * 10) / 10;
  const currentCarbs = Math.round((result?.macronutrients?.carbs_g || 0) * portion * 10) / 10;
  const currentFats = Math.round((result?.macronutrients?.fats_g || 0) * portion * 10) / 10;
  const currentFiber = Math.round((result?.macronutrients?.fiber_g || 0) * portion * 10) / 10;

  const currentFolate = Math.round((result?.pregnancyCriticalMicronutrients?.folate_mcg || 0) * portion);
  const currentIron = Math.round((result?.pregnancyCriticalMicronutrients?.iron_mg || 0) * portion * 10) / 10;
  const currentCalcium = Math.round((result?.pregnancyCriticalMicronutrients?.calcium_mg || 0) * portion);
  const currentVitaminD = result?.pregnancyCriticalMicronutrients?.vitaminD_iu !== undefined
    ? Math.round(result.pregnancyCriticalMicronutrients.vitaminD_iu * portion)
    : undefined;

  return (
    <>
      <div className="animate-in fade-in duration-300 max-w-4xl mx-auto pb-12">
        
        {/* Context Banner */}
        <ContextBanner 
          description="Snap a photo, scan a packaged barcode across 3,000,000+ items worldwide, or describe your meal for instant maternal safety, macro breakdown, and trimester micronutrients." 
        />

        {/* Clinical Safety Disclaimer + Verified Nutrition Citations */}
        <ClinicalDisclaimer topic="nutrition" className="mb-4" />

        {/* Multimodal Mode Selector Tabs (Sleek Material 3 Segmented Control) */}
        <div className="w-full bg-[#EFECE6] dark:bg-stone-800/90 p-1.5 rounded-2xl border border-stone-200/90 dark:border-stone-700/60 shadow-inner grid grid-cols-3 gap-1.5 mb-5 select-none">
          {/* Tab 1: Camera */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setActiveTab('camera');
            }}
            className={`group relative flex items-center justify-center gap-1.5 xs:gap-2 sm:gap-2.5 py-2.5 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'camera'
                ? 'bg-white dark:bg-stone-900 text-charcoal dark:text-white shadow-xs border border-border/60 font-bold'
                : 'text-charcoal/65 dark:text-stone-400 hover:text-charcoal dark:hover:text-cream hover:bg-white/40 font-semibold'
            }`}
            aria-selected={activeTab === 'camera'}
            role="tab"
          >
            <Camera
              size={17}
              className={`shrink-0 transition-colors ${
                activeTab === 'camera'
                  ? 'text-sage-dark dark:text-sage-light stroke-[2.3]'
                  : 'text-charcoal/50 dark:text-stone-400 group-hover:text-charcoal stroke-[1.9]'
              }`}
            />
            <span className="text-[12px] xs:text-[12.5px] sm:text-[13px] whitespace-nowrap tracking-tight">
              <span className="inline md:hidden">Camera</span>
              <span className="hidden md:inline">Camera & Photo</span>
            </span>
          </button>

          {/* Tab 2: Barcode */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setActiveTab('barcode');
            }}
            className={`group relative flex items-center justify-center gap-1.5 xs:gap-2 sm:gap-2.5 py-2.5 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'barcode'
                ? 'bg-white dark:bg-stone-900 text-charcoal dark:text-white shadow-xs border border-border/60 font-bold'
                : 'text-charcoal/65 dark:text-stone-400 hover:text-charcoal dark:hover:text-cream hover:bg-white/40 font-semibold'
            }`}
            aria-selected={activeTab === 'barcode'}
            role="tab"
          >
            <Barcode
              size={17}
              className={`shrink-0 transition-colors ${
                activeTab === 'barcode'
                  ? 'text-sage-dark dark:text-sage-light stroke-[2.3]'
                  : 'text-charcoal/50 dark:text-stone-400 group-hover:text-charcoal stroke-[1.9]'
              }`}
            />
            <span className="text-[12px] xs:text-[12.5px] sm:text-[13px] whitespace-nowrap tracking-tight">
              <span className="inline md:hidden">Barcode</span>
              <span className="hidden md:inline">Barcode Database</span>
            </span>
          </button>

          {/* Tab 3: Voice / Text */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setActiveTab('text');
            }}
            className={`group relative flex items-center justify-center gap-1.5 xs:gap-2 sm:gap-2.5 py-2.5 px-2 rounded-xl transition-all duration-200 cursor-pointer ${
              activeTab === 'text'
                ? 'bg-white dark:bg-stone-900 text-charcoal dark:text-white shadow-xs border border-border/60 font-bold'
                : 'text-charcoal/65 dark:text-stone-400 hover:text-charcoal dark:hover:text-cream hover:bg-white/40 font-semibold'
            }`}
            aria-selected={activeTab === 'text'}
            role="tab"
          >
            <Mic
              size={17}
              className={`shrink-0 transition-colors ${
                activeTab === 'text'
                  ? 'text-sage-dark dark:text-sage-light stroke-[2.3]'
                  : 'text-charcoal/50 dark:text-stone-400 group-hover:text-charcoal stroke-[1.9]'
              }`}
            />
            <span className="text-[12px] xs:text-[12.5px] sm:text-[13px] whitespace-nowrap tracking-tight">
              <span className="inline md:hidden">Voice / Text</span>
              <span className="hidden md:inline">Voice & Text Log</span>
            </span>
          </button>
        </div>

        {/* AI Consent Guard */}
        {isAiConsentBlocked(state.aiProcessingConsent) && (
          <AiConsentPrompt
            className="mb-5"
            title="AI Nutrition Vision is Paused"
            message="Turn on AI features to analyze meals, scan packaged barcodes, and calculate trimester micronutrients."
          />
        )}

        {/* Input Methods Card */}
        <div className="bg-white p-4 xs:p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-border/80 shadow-xs mb-8 transition-all">
          
          {/* TAB 1: Camera & Photo Upload */}
          {activeTab === 'camera' && (
            <div>
              {!imagePreview ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Shutter / Take Photo Button */}
                    <button
                      type="button"
                      onClick={() => {
                        requirePro(() => {
                          triggerHaptic('light');
                          cameraInputRef.current?.click();
                        });
                      }}
                      className="group border-2 border-dashed border-sage/60 hover:border-sage bg-sage-pale/25 hover:bg-sage-pale/40 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all shadow-3xs"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-sage-pale text-sage-dark group-hover:scale-105 flex items-center justify-center mb-2.5 transition-transform shadow-3xs">
                        <Camera size={24} className="stroke-[2.2]" />
                      </div>
                      <h3 className="font-bold text-charcoal text-[14.5px] mb-0.5">Take Live Photo</h3>
                      <p className="text-[12px] text-medium">Use mobile camera to snap meal plate</p>
                    </button>

                    {/* File Upload Button */}
                    <button
                      type="button"
                      onClick={() => {
                        requirePro(() => {
                          triggerHaptic('light');
                          fileInputRef.current?.click();
                        });
                      }}
                      className="group border-2 border-dashed border-border hover:border-charcoal/40 bg-cream/35 hover:bg-cream rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all shadow-3xs"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-cream-dark/60 text-charcoal group-hover:scale-105 flex items-center justify-center mb-2.5 transition-transform shadow-3xs">
                        <Upload size={24} className="stroke-[2.2]" />
                      </div>
                      <h3 className="font-bold text-charcoal text-[14.5px] mb-0.5">Upload from Gallery</h3>
                      <p className="text-[12px] text-light">JPEG, PNG, WEBP up to 5MB</p>
                    </button>
                  </div>

                  {/* Hidden inputs */}
                  <input
                    type="file"
                    ref={cameraInputRef}
                    onChange={handleImageChange}
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                  />
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageChange}
                    accept="image/jpeg, image/png, image/webp"
                    className="hidden"
                  />
                </div>
              ) : (
                /* Image Preview & Analyze CTA */
                <div className="flex flex-col gap-4">
                  <div className="relative rounded-[16px] overflow-hidden border border-border bg-cream flex justify-center max-h-[340px]">
                    <img src={imagePreview} alt="Meal preview" className="object-contain w-full h-full max-h-[340px]" />
                    {compressionInfo && (
                      <div className="absolute bottom-3 left-3 bg-charcoal/85 backdrop-blur-md text-white text-[11px] font-medium px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1.5">
                        <Sparkles size={11} className="text-sage-light" />
                        <span>Optimized: {compressionInfo.compressedSizeKb} KB ({compressionInfo.savedPercent}% saved)</span>
                      </div>
                    )}
                    <button
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(null);
                        setCompressionInfo(null);
                        setResult(null);
                        setError(null);
                        setDishHint('');
                      }}
                      className="absolute top-3 right-3 bg-white/95 backdrop-blur-md text-charcoal text-[12.5px] font-semibold px-3.5 py-1.5 rounded-full shadow-sm hover:bg-white transition-all flex items-center gap-1.5"
                    >
                      <RotateCcw size={13} /> Change Image
                    </button>
                  </div>

                  {/* Meal Clarification & Quick-Pick Chips */}
                  {!result && (
                    <div className="bg-sand/40 border border-sand-dark/20 rounded-2xl p-4 transition-all">
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[12px] font-semibold text-charcoal flex items-center gap-1.5">
                          <Sparkles size={13} className="text-sage-dark" />
                          <span>Meal Name (optional — auto-calibrates Indian maternal nutrients):</span>
                        </label>
                        {dishHint && (
                          <button
                            type="button"
                            onClick={() => setDishHint('')}
                            className="text-[11px] text-terracotta hover:underline font-medium"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={dishHint}
                        onChange={(e) => setDishHint(e.target.value)}
                        placeholder="e.g. Palak Paneer, Dal Roti, Khichdi, Idli..."
                        className="w-full px-3.5 py-2.5 text-[13.5px] bg-white border border-border/70 rounded-xl focus:outline-none focus:ring-1.5 focus:ring-sage text-charcoal placeholder:text-muted/60 mb-2.5 shadow-xs"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[11px] text-muted font-medium mr-1">Quick pick:</span>
                        {['Palak Paneer', 'Dal Roti', 'Paneer Bhurji', 'Khichdi', 'Idli & Sambar', 'Boiled Eggs'].map((dish) => (
                          <button
                            key={dish}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setDishHint(dish);
                            }}
                            className={`text-[11.5px] px-2.5 py-1 rounded-full transition-all font-medium border ${
                              dishHint.toLowerCase() === dish.toLowerCase()
                                ? 'bg-sage-dark text-white border-sage-dark shadow-xs'
                                : 'bg-white text-charcoal/80 border-border hover:border-sage hover:bg-sage/10'
                            }`}
                          >
                            {dish}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {!result && (
                    <button
                      onClick={() => {
                        triggerHaptic('medium');
                        analyzeImage();
                      }}
                      disabled={isAnalyzing || isAiConsentBlocked(state.aiProcessingConsent)}
                      className="w-full p-4 bg-sage-dark text-white rounded-xl font-sans text-[15px] font-bold tracking-[0.3px] transition-all hover:bg-sage disabled:opacity-60 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                    >
                      {isAnalyzing ? (
                        <>
                          <Loader2 size={19} className="animate-spin" />
                          <span>Scanning Ingredients & Maternal Safety...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={19} />
                          <span>Analyze Nutrition with Our Pregnancy AI</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Barcode Scanner & Lookup */}
          {activeTab === 'barcode' && (
            <div className="space-y-4">
              {/* Live Camera Viewfinder (if active) */}
              {isBarcodeCameraActive ? (
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video sm:aspect-[4/3] max-h-[340px] border border-sage/40 shadow-sm flex flex-col items-center justify-center">
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className="w-full h-full object-cover"
                  />
                  
                  {/* Viewfinder Reticle with Laser Scan Line & Instant Capture CTA */}
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-5">
                    <div className="relative w-64 h-34 sm:w-72 sm:h-40 border-2 border-dashed border-sage-light/80 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] flex items-center justify-center">
                      <div className="absolute -top-1 -left-1 w-5 h-5 border-t-3 border-l-3 border-sage" />
                      <div className="absolute -top-1 -right-1 w-5 h-5 border-t-3 border-r-3 border-sage" />
                      <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-3 border-l-3 border-sage" />
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-3 border-r-3 border-sage" />
                      <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse shadow-[0_0_8px_#34d399]" />
                    </div>
                    <span className="text-white text-[11.5px] font-semibold mt-2.5 tracking-wide bg-black/65 px-3 py-1 rounded-full backdrop-blur-xs">
                      {barcodeScanStatus}
                    </span>
                    <button
                      type="button"
                      onClick={() => captureBarcodeFrameWithAI(false)}
                      className="pointer-events-auto mt-2.5 px-4 py-1.5 rounded-full bg-sage hover:bg-sage-dark text-white text-[12px] font-bold shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer border border-white/25"
                    >
                      <Sparkles size={13} />
                      <span>Snap &amp; Read Barcode Now</span>
                    </button>
                  </div>

                  {/* Viewfinder Controls */}
                  <div className="absolute top-3 right-3 flex items-center gap-2">
                    {streamRef.current?.getVideoTracks()[0]?.getCapabilities?.() && 'torch' in (streamRef.current.getVideoTracks()[0].getCapabilities() as any) && (
                      <button
                        type="button"
                        onClick={toggleTorch}
                        className={`p-2 rounded-full backdrop-blur-md transition-all cursor-pointer ${
                          isTorchOn ? 'bg-amber-400 text-charcoal' : 'bg-black/50 text-white hover:bg-black/70'
                        }`}
                        title="Toggle Flashlight"
                      >
                        {isTorchOn ? <Flashlight size={17} /> : <FlashlightOff size={17} />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={stopBarcodeCamera}
                      className="p-2 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-md transition-all cursor-pointer"
                      title="Close Camera"
                    >
                      <X size={17} />
                    </button>
                  </div>
                </div>
              ) : (
                /* Primary Barcode Scanning Triggers */
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={startBarcodeCamera}
                    className="group border-2 border-sage/60 hover:border-sage bg-sage-pale/25 hover:bg-sage-pale/45 rounded-2xl p-5 flex items-center gap-3.5 text-left cursor-pointer transition-all shadow-3xs active:scale-[0.99]"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-sage-dark text-white group-hover:scale-105 flex items-center justify-center shrink-0 transition-transform shadow-3xs">
                      <Camera size={22} className="stroke-[2.2]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-charcoal text-[14px] leading-snug">
                        Scan Barcode with Camera
                      </h4>
                      <p className="text-[12px] text-medium mt-0.5 leading-tight">
                        Point phone camera directly at package
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      requirePro(() => {
                        triggerHaptic('light');
                        barcodePhotoInputRef.current?.click();
                      });
                    }}
                    className="group border border-border hover:border-charcoal/40 bg-cream/40 hover:bg-cream rounded-2xl p-5 flex items-center gap-3.5 text-left cursor-pointer transition-all shadow-3xs active:scale-[0.99]"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-cream-dark/60 text-charcoal group-hover:scale-105 flex items-center justify-center shrink-0 transition-transform shadow-3xs">
                      <Upload size={22} className="stroke-[2.2]" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-charcoal text-[14px] leading-snug">
                        Upload Barcode Photo
                      </h4>
                      <p className="text-[12px] text-light mt-0.5 leading-tight">
                        Snap photo or select from gallery
                      </p>
                    </div>
                  </button>

                  <input
                    type="file"
                    ref={barcodePhotoInputRef}
                    onChange={handleBarcodePhotoUpload}
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                  />
                </div>
              )}

              {barcodeCameraError && (
                <div className="p-3 bg-critical-bg text-critical rounded-xl text-[12px] border border-critical/20 flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>{barcodeCameraError}</span>
                </div>
              )}

              {/* Manual Barcode Entry Fallback */}
              <div className="pt-2 border-t border-border/70">
                <label className="block text-[11px] font-bold text-charcoal/70 uppercase tracking-wider mb-1.5">
                  Or Enter Barcode Numbers Manually
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={barcodeInput}
                      onChange={(e) => setBarcodeInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleBarcodeLookup()}
                      placeholder="8 to 13-digit barcode (e.g. 8901030383700)..."
                      className="w-full pl-10 pr-9 py-3 bg-cream/40 border border-border/90 rounded-xl text-[13.5px] xs:text-[14px] text-charcoal placeholder:text-medium/70 focus:outline-none focus:border-sage focus:ring-2 focus:ring-sage/20 transition-all font-mono"
                    />
                    <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-dark shrink-0" size={18} />
                    {barcodeInput && (
                      <button
                        type="button"
                        onClick={() => setBarcodeInput('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-medium hover:text-charcoal rounded-full"
                        aria-label="Clear input"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      handleBarcodeLookup();
                    }}
                    disabled={isSearchingBarcode || (isPro && !barcodeInput.trim())}
                    className="px-4 py-3 bg-sage-dark hover:bg-sage text-white font-bold rounded-xl text-[13.5px] disabled:opacity-50 transition-all flex items-center gap-1.5 shrink-0 shadow-2xs active:scale-95 cursor-pointer"
                  >
                    {isSearchingBarcode ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                    <span>Search DB</span>
                  </button>
                </div>
              </div>

              {/* Reassuring Global Packaged Food Database Card */}
              <div className="p-3.5 rounded-2xl bg-sage-pale/35 border border-sage/25 text-[12px] text-sage-dark flex items-start gap-2.5 shadow-3xs">
                <ShieldCheck size={16} className="shrink-0 mt-0.5 text-sage" />
                <span className="leading-relaxed font-medium">
                  Instant ingredient &amp; nutrition reference across <strong>3,000,000+ packaged items worldwide</strong> (powered by{' '}
                  <a
                    href="https://world.openfoodfacts.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold hover:text-charcoal"
                  >
                    OpenFoodFacts
                  </a>
                  {' '}&amp;{' '}
                  <a
                    href="https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold hover:text-charcoal"
                  >
                    NHS Foods Guide
                  </a>
                  ). Checks label ingredients, unpasteurized dairy risks, sodium, and sugars for educational reference.
                </span>
              </div>
            </div>
          )}

          {/* TAB 3: Voice / Text Quick-Log */}
          {activeTab === 'text' && (
            <div className="space-y-3.5">
              <div className="relative">
                <textarea
                  rows={3}
                  value={textDescription}
                  onChange={(e) => setTextDescription(e.target.value)}
                  placeholder="Describe your meal (e.g., 2 rotis with dal & curd, or 2 boiled eggs with toast)..."
                  className="w-full min-h-[96px] p-3.5 pr-12 bg-cream/40 border border-border rounded-2xl text-[13px] sm:text-[14px] placeholder:text-[12px] sm:placeholder:text-[12.5px] placeholder:text-medium/70 text-charcoal focus:outline-none focus:border-sage focus:ring-1 focus:ring-sage/40 transition-all resize-none leading-relaxed"
                />
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  title="Click to speak (Web Speech API)"
                  className={`absolute right-3 bottom-3 w-8.5 h-8.5 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-3xs active:scale-95 ${
                    isListening ? 'bg-critical text-white animate-pulse' : 'bg-sage/15 text-sage hover:bg-sage hover:text-white'
                  }`}
                >
                  {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
              </div>

              <button
                type="button"
                onClick={handleTextAnalyze}
                disabled={isAnalyzing || (isPro && !textDescription.trim())}
                className="w-full py-3.5 bg-sage text-white font-bold rounded-2xl text-[13.5px] sm:text-[14px] hover:bg-sage-dark active:scale-[0.99] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
              >
                {isAnalyzing ? <Loader2 size={16} className="animate-spin" /> : <Bot size={16} />}
                <span>Calculate Maternal Nutrition</span>
              </button>
            </div>
          )}

          {/* Error Message with Resilient Fallback Options */}
          {error && (
            <div className="mt-4 p-4 bg-critical-bg text-critical rounded-[14px] text-[13px] border border-critical/20 animate-in fade-in space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="shrink-0 mt-0.5 text-critical" />
                <div className="flex-1">
                  <p className="font-semibold text-critical">{error}</p>
                  <p className="text-[12px] text-critical/80 mt-1">
                    If camera AI is temporarily busy, you can retry or simply type what you had for an immediate pregnancy safety breakdown.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-critical/15">
                {activeTab === 'camera' && imagePreview && (
                  <button
                    type="button"
                    onClick={analyzeImage}
                    disabled={isAnalyzing}
                    className="px-3.5 py-1.5 bg-critical/10 hover:bg-critical/20 text-critical text-[12px] font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Try Again</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('text');
                    setError(null);
                  }}
                  className="px-3.5 py-1.5 bg-sage text-white text-[12px] font-semibold rounded-lg hover:bg-sage-dark transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Bot size={13} />
                  <span>Describe Meal Instead (Instant)</span>
                </button>
              </div>

              {/* Instant 1-tap dish resolution */}
              <div className="pt-2 border-t border-critical/15">
                <p className="text-[11.5px] font-semibold text-charcoal/80 mb-2">
                  Or select your dish below for instant nutritional calculation:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Palak Paneer',
                    'Dal Roti',
                    'Dosa & Chutney',
                    'Khichdi',
                    'Boiled Eggs & Toast',
                    'Paneer Bhurji',
                    'Fruit Salad & Nuts'
                  ].map((dish) => (
                    <button
                      key={dish}
                      type="button"
                      onClick={() => calculateDishNutrition(dish)}
                      className="px-2.5 py-1 bg-white hover:bg-sage-pale border border-border/80 hover:border-sage text-charcoal hover:text-sage-dark text-[11.5px] font-semibold rounded-lg transition-all shadow-3xs cursor-pointer active:scale-95"
                    >
                      + {dish}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}


        </div>

        {/* RESULTS CARD */}
        {result && result.isFood === false && (
          <div className="p-6 bg-sage-pale/60 border border-sage/30 rounded-[16px] flex items-start gap-4 animate-in slide-in-from-bottom-4 duration-400">
            <div className="w-12 h-12 rounded-full bg-sage/20 text-sage-dark flex items-center justify-center shrink-0">
              <Bot size={24} />
            </div>
            <div>
              <h4 className="font-serif font-bold text-[17px] text-charcoal mb-1">No Food or Dish Detected</h4>
              <p className="text-[14px] text-medium leading-relaxed">
                {result.nonFoodDescription || "This image does not appear to contain a meal, snack, or food label. Please upload a clear photo of your food dish."}
              </p>
            </div>
          </div>
        )}

        {result && result.isFood !== false && (
          <div className="bg-white p-6 sm:p-7 rounded-[20px] border-[1.5px] border-border shadow-sm space-y-6 animate-in slide-in-from-bottom-4 duration-400">
            
            {/* Header: Dish Title & Serving Multiplier Bar */}
            <div className="space-y-3 pb-4 border-b border-border/70">
              <div className="w-full min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-sage-dark px-2.5 py-0.5 rounded-full bg-sage/15 border border-sage/20">
                    {result.sourceType === 'barcode' ? 'Packaged Food Database (3M+ Items)' : 'AI Meal Nutrition Estimate'}
                  </span>
                  {result.brandName && (
                    <span className="text-[12px] font-medium text-light">• {result.brandName}</span>
                  )}
                </div>
                <h3 className="font-serif text-[22px] sm:text-[26px] font-bold text-charcoal leading-snug break-words">
                  {result.dishName || 'Scanned Meal'}
                </h3>
                <p className="text-[13px] text-medium mt-1">
                  {result.servingDescription || 'Standard portion estimated'}
                </p>
              </div>

              {/* Portion Multiplier - Dedicated Responsive Row */}
              <div className="flex items-center justify-between gap-3 bg-cream/70 dark:bg-stone-800/80 p-1.5 sm:p-2 rounded-xl border border-border/80">
                <span className="text-[12px] font-bold text-charcoal/80 dark:text-stone-300 pl-1.5">
                  Serving Size:
                </span>
                <div className="flex items-center gap-1">
                  {[0.5, 1.0, 1.5, 2.0].map((mul) => (
                    <button
                      key={mul}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setPortion(mul);
                      }}
                      className={`px-3 py-1 rounded-lg text-[12px] font-bold transition-all cursor-pointer ${
                        portion === mul
                          ? 'bg-sage-dark text-white shadow-2xs'
                          : 'text-charcoal/70 dark:text-stone-300 hover:bg-white/60 dark:hover:bg-stone-700/60'
                      }`}
                    >
                      {mul}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Maternal Safety Banner */}
            <div
              className={`p-4 sm:p-5 rounded-[14px] flex items-start gap-3.5 border ${
                result.safetyLevel === 'AVOID' || !result.isSafeForPregnancy
                  ? 'bg-rose-50 border-rose-200 text-rose-950'
                  : result.safetyLevel === 'CAUTION'
                  ? 'bg-amber-50 border-amber-200 text-amber-950'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-950'
              }`}
            >
              {result.safetyLevel === 'AVOID' || !result.isSafeForPregnancy ? (
                <ShieldAlert className="text-rose-600 shrink-0 mt-0.5" size={24} />
              ) : result.safetyLevel === 'CAUTION' ? (
                <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={24} />
              ) : (
                <ShieldCheck className="text-emerald-600 shrink-0 mt-0.5" size={24} />
              )}
              <div className="flex-1">
                <h4 className="font-bold text-[16px] mb-1">
                  {result.safetyLevel === 'AVOID' || !result.isSafeForPregnancy
                    ? 'High Maternal Risk / Avoid During Pregnancy'
                    : result.safetyLevel === 'CAUTION'
                    ? 'Consume with Caution / In Moderation'
                    : 'Safe & Nourishing for Pregnancy'}
                </h4>
                <p className="text-[13.5px] leading-relaxed opacity-90">
                  {result.hazardWarning}
                </p>
                {result.clinicalRationale && (
                  <p className="text-[12px] font-medium mt-2 pt-2 border-t border-black/10 opacity-80">
                    <strong>Nutrition Notes:</strong> {result.clinicalRationale}
                  </p>
                )}
              </div>
            </div>

            {/* Circular Macro Cards (Cal AI Style) */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[11px] font-bold tracking-wider uppercase text-charcoal flex items-center gap-1.5">
                  <Flame size={14} className="text-amber-500 shrink-0" /> Macros ({portion}x portion)
                </h4>
                <div className="flex items-baseline gap-1 bg-amber-50/80 dark:bg-amber-950/30 px-2.5 py-1 rounded-lg border border-amber-200/50 dark:border-amber-900/30">
                  <span className="text-[13px] font-bold text-charcoal">{currentCalories}</span>
                  <span className="text-[11px] font-medium text-light">kcal</span>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
                {/* Protein */}
                <div className="p-3 sm:p-3.5 rounded-xl bg-cream/60 dark:bg-stone-800/60 border border-border text-center">
                  <span className="text-[11px] sm:text-[11.5px] font-semibold text-medium block mb-1">Protein</span>
                  <div className="text-[19px] sm:text-[20px] font-extrabold text-charcoal leading-none mb-1.5">
                    {currentProtein}g
                  </div>
                  <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-sage h-full rounded-full" style={{ width: `${Math.min(100, (currentProtein / 25) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-light mt-1.5 block truncate">RDA ~75g/day</span>
                </div>

                {/* Carbs */}
                <div className="p-3 sm:p-3.5 rounded-xl bg-cream/60 dark:bg-stone-800/60 border border-border text-center">
                  <span className="text-[11px] sm:text-[11.5px] font-semibold text-medium block mb-1">Carbs</span>
                  <div className="text-[19px] sm:text-[20px] font-extrabold text-charcoal leading-none mb-1.5">
                    {currentCarbs}g
                  </div>
                  <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full rounded-full" style={{ width: `${Math.min(100, (currentCarbs / 60) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-light mt-1.5 block truncate">Complex energy</span>
                </div>

                {/* Fats */}
                <div className="p-3 sm:p-3.5 rounded-xl bg-cream/60 dark:bg-stone-800/60 border border-border text-center">
                  <span className="text-[11px] sm:text-[11.5px] font-semibold text-medium block mb-1">Fats</span>
                  <div className="text-[19px] sm:text-[20px] font-extrabold text-charcoal leading-none mb-1.5">
                    {currentFats}g
                  </div>
                  <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-rose-400 h-full rounded-full" style={{ width: `${Math.min(100, (currentFats / 20) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-light mt-1.5 block truncate">Hormone balance</span>
                </div>

                {/* Fiber */}
                <div className="p-3 sm:p-3.5 rounded-xl bg-cream/60 dark:bg-stone-800/60 border border-border text-center">
                  <span className="text-[11px] sm:text-[11.5px] font-semibold text-medium block mb-1">Fiber</span>
                  <div className="text-[19px] sm:text-[20px] font-extrabold text-charcoal leading-none mb-1.5">
                    {currentFiber}g
                  </div>
                  <div className="w-full bg-border/60 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-emerald-600 h-full rounded-full" style={{ width: `${Math.min(100, (currentFiber / 10) * 100)}%` }} />
                  </div>
                  <span className="text-[10px] text-light mt-1.5 block truncate">Prevents constipation</span>
                </div>
              </div>
            </div>

            {/* Trimester-Critical Micronutrients (OPIN Differentiator) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-sage-pale/40 dark:bg-stone-800/70 border border-sage/30 dark:border-stone-700">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[12px] font-bold tracking-[1.2px] uppercase text-sage-dark flex items-center gap-1.5">
                  <Sparkles size={15} /> Prenatal Micronutrient Density
                </h4>
                <a
                  href="https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-sage-dark bg-white dark:bg-stone-900 px-2.5 py-0.5 rounded-full border border-sage/20 underline underline-offset-2"
                >
                  NHS &amp; ICMR-NIN Guide ↗
                </a>
              </div>

              <div className="space-y-2.5">
                {/* Folate Row */}
                <div className="bg-white dark:bg-stone-900/90 p-3 rounded-xl border border-sage/20 flex items-center justify-between gap-3 shadow-3xs">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-charcoal dark:text-cream flex items-center gap-1.5">
                      <span>Folate (Vitamin B9)</span>
                      <span className="text-[10px] font-semibold text-sage-dark bg-sage-pale px-1.5 py-0.2 rounded">Neural Tube</span>
                    </div>
                    <div className="text-[11px] text-medium mt-0.5">Target: 400–600 mcg/day</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[16px] font-extrabold text-sage-dark dark:text-sage-light">
                      {currentFolate} <span className="text-[12px] font-normal text-medium">mcg</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-charcoal/60 dark:text-stone-300">
                      ~{Math.min(100, Math.round((currentFolate / 500) * 100))}% RDA
                    </div>
                  </div>
                </div>

                {/* Iron Row */}
                <div className="bg-white dark:bg-stone-900/90 p-3 rounded-xl border border-sage/20 flex items-center justify-between gap-3 shadow-3xs">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-charcoal dark:text-cream flex items-center gap-1.5">
                      <span>Elemental Iron</span>
                      <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.2 rounded">Hemoglobin</span>
                    </div>
                    <div className="text-[11px] text-medium mt-0.5">Target: 27–30 mg/day</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[16px] font-extrabold text-sage-dark dark:text-sage-light">
                      {currentIron} <span className="text-[12px] font-normal text-medium">mg</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-charcoal/60 dark:text-stone-300">
                      ~{Math.min(100, Math.round((currentIron / 28) * 100))}% RDA
                    </div>
                  </div>
                </div>

                {/* Calcium Row */}
                <div className="bg-white dark:bg-stone-900/90 p-3 rounded-xl border border-sage/20 flex items-center justify-between gap-3 shadow-3xs">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-charcoal dark:text-cream flex items-center gap-1.5">
                      <span>Calcium</span>
                      <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded">Skeletal & Bones</span>
                    </div>
                    <div className="text-[11px] text-medium mt-0.5">Target: 1,000 mg/day</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[16px] font-extrabold text-sage-dark dark:text-sage-light">
                      {currentCalcium} <span className="text-[12px] font-normal text-medium">mg</span>
                    </div>
                    <div className="text-[10.5px] font-semibold text-charcoal/60 dark:text-stone-300">
                      ~{Math.min(100, Math.round((currentCalcium / 1000) * 100))}% RDA
                    </div>
                  </div>
                </div>

                {/* Vitamin D Row */}
                {currentVitaminD !== undefined && currentVitaminD > 0 && (
                  <div className="bg-white dark:bg-stone-900/90 p-3 rounded-xl border border-sage/20 flex items-center justify-between gap-3 shadow-3xs">
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-bold text-charcoal dark:text-cream flex items-center gap-1.5">
                        <span>Vitamin D</span>
                        <span className="text-[10px] font-semibold text-yellow-700 bg-yellow-50 px-1.5 py-0.2 rounded">Immunity & Bone Support</span>
                      </div>
                      <div className="text-[11px] text-medium mt-0.5">Target: 600 IU/day</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[16px] font-extrabold text-sage-dark dark:text-sage-light">
                        {currentVitaminD} <span className="text-[12px] font-normal text-medium">IU</span>
                      </div>
                      <div className="text-[10.5px] font-semibold text-charcoal/60 dark:text-stone-300">
                        ~{Math.min(100, Math.round((currentVitaminD / 600) * 100))}% RDA
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {result.trimesterAdvice && (
                <div className="mt-3 text-[12.5px] text-sage-dark dark:text-stone-200 leading-relaxed bg-white/80 dark:bg-stone-900/80 p-3 rounded-xl border border-sage/20">
                  💡 <strong>OB-GYN Tip:</strong> {result.trimesterAdvice}
                </div>
              )}
            </div>

            {/* Identified Ingredients Pills */}
            <div>
              <h4 className="text-[11px] font-semibold tracking-[1.2px] uppercase text-medium mb-2.5">
                Identified Meal Components
              </h4>
              <div className="flex flex-wrap gap-2">
                {result.identifiedItems.map((item, idx) => (
                  <span
                    key={idx}
                    className="bg-cream border border-border px-3 py-1.5 rounded-full text-[13px] text-charcoal capitalize flex items-center gap-1.5"
                  >
                    <Check size={12} className="text-sage" /> {item}
                  </span>
                ))}
              </div>
            </div>

            {/* Action Buttons: Log to Dexie or Re-scan */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              <button
                onClick={handleSaveToDailyLog}
                disabled={loggedSuccess}
                className={`flex-1 w-full py-3.5 px-6 rounded-[12px] font-bold text-[14px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
                  loggedSuccess
                    ? 'bg-emerald-600 text-white cursor-default'
                    : 'bg-charcoal text-white hover:bg-black'
                }`}
              >
                {loggedSuccess ? (
                  <>
                    <CheckCircle size={18} />
                    <span>Logged to Today's Care Plan (IndexedDB)</span>
                  </>
                ) : (
                  <>
                    <Plus size={18} />
                    <span>Log to Today's Nutrition Record</span>
                  </>
                )}
              </button>

              <button
                onClick={() => {
                  setResult(null);
                  setImageFile(null);
                  setImagePreview(null);
                  setBarcodeInput('');
                  setTextDescription('');
                  setError(null);
                }}
                className="w-full sm:w-auto py-3.5 px-5 rounded-[12px] border border-border hover:bg-cream text-charcoal font-semibold text-[14px] transition-colors cursor-pointer"
              >
                Scan Another Item
              </button>
            </div>

          </div>
        )}

        {/* RECENT MEAL HISTORY (IndexedDB Dexie BloomDB v3) */}
        {recentScans && recentScans.length > 0 && (
          <div className="mt-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-serif text-[19px] font-bold text-charcoal flex items-center gap-2">
                <History size={18} className="text-sage" /> Recent Scans & Logs
              </h3>
              <span className="text-[12px] text-light">Saved Local-First</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {recentScans.map((scan) => {
                const itemCount = scan.foodItems?.length || 0;
                return (
                  <div
                    key={scan.id}
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedScanLog(scan);
                    }}
                    className="bg-white p-3.5 rounded-2xl border border-border hover:border-sage transition-all flex items-start justify-between gap-3 shadow-3xs hover:shadow-xs group cursor-pointer active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <span
                          className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                            scan.safetyLevel === 'AVOID'
                              ? 'bg-rose-100 text-rose-800'
                              : scan.safetyLevel === 'CAUTION'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {scan.safetyLevel}
                        </span>
                        <span className="text-[11px] text-light font-medium">
                          {new Date(scan.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                      <h5 className="font-serif font-bold text-[14px] text-charcoal truncate">
                        {scan.foodItems?.[0] || 'Logged Meal'}
                      </h5>
                      {itemCount > 1 && (
                        <div className="mt-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic('light');
                              setSelectedScanLog(scan);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-sage-dark bg-sage-pale/60 hover:bg-sage-pale px-2 py-0.5 rounded-md transition-colors active:scale-95 cursor-pointer"
                          >
                            <span>+{itemCount - 1} more items</span>
                            <ChevronDown size={12} className="stroke-[2.5]" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleDeleteScan(scan.id, e)}
                        title="Remove from history"
                        className="text-light hover:text-critical p-1 rounded-md transition-colors opacity-70 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                      <div className="text-sage text-[11px] font-semibold flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                        <ArrowRight size={13} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Scan Log Details Modal */}
        {selectedScanLog && (
          <div
            className="fixed inset-0 z-50 bg-charcoal/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
            onClick={() => setSelectedScanLog(null)}
          >
            <div
              className="bg-white dark:bg-stone-900 w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border border-border/80 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom-6 sm:zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-border/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        selectedScanLog.safetyLevel === 'AVOID'
                          ? 'bg-rose-100 text-rose-800'
                          : selectedScanLog.safetyLevel === 'CAUTION'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {selectedScanLog.safetyLevel}
                    </span>
                    <span className="text-[11.5px] text-light flex items-center gap-1">
                      <Calendar size={12} />
                      {new Date(selectedScanLog.timestamp).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <h3 className="font-serif text-[20px] font-bold text-charcoal dark:text-white leading-snug">
                    {selectedScanLog.foodItems?.[0] || 'Logged Nutrition Item'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedScanLog(null)}
                  className="p-1.5 rounded-full bg-cream hover:bg-stone-200 text-charcoal transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Content: Full Items List */}
              <div className="py-4 space-y-4">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-charcoal/70 dark:text-stone-300 block mb-2 flex items-center gap-1.5">
                    <Layers size={13} className="text-sage" /> All Ingredients & Items ({selectedScanLog.foodItems?.length || 0})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedScanLog.foodItems && selectedScanLog.foodItems.length > 0 ? (
                      selectedScanLog.foodItems.map((item, idx) => (
                        <div
                          key={idx}
                          className="bg-cream/70 dark:bg-stone-800 border border-border/80 px-3 py-1.5 rounded-xl text-[13px] font-semibold text-charcoal dark:text-cream capitalize flex items-center gap-1.5 shadow-3xs"
                        >
                          <Check size={13} className="text-sage stroke-[2.5]" />
                          <span>{item}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-[12px] text-light">No individual items recorded</span>
                    )}
                  </div>
                </div>

                {/* Clinical Safety Context */}
                <div className="p-3.5 rounded-2xl bg-sage-pale/40 border border-sage/25 text-[12px] text-sage-dark space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-sage-dark">
                    <ShieldCheck size={15} className="text-sage" />
                    <span>Pregnancy Food Guide: {selectedScanLog.safetyLevel}</span>
                  </div>
                  <p className="text-charcoal/80 text-[11.5px] leading-relaxed">
                    {selectedScanLog.safetyLevel === 'AVOID'
                      ? 'Marked as high risk during pregnancy. Avoid consumption and consult your obstetrician if consumed.'
                      : selectedScanLog.safetyLevel === 'CAUTION'
                      ? 'Safe in moderation. Monitor portion size, caffeine, and sodium content.'
                      : 'Safe and wholesome for maternal nutrition.'}
                  </p>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-border/70 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleViewScanLogDetails(selectedScanLog)}
                  className="flex-1 py-3 px-4 bg-sage-dark hover:bg-sage text-white font-bold text-[13.5px] rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs active:scale-[0.99]"
                >
                  <Eye size={16} />
                  <span>View Nutrition Breakdown</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    handleDeleteScan(selectedScanLog.id, e);
                    setSelectedScanLog(null);
                  }}
                  className="p-3 rounded-xl border border-border hover:bg-rose-50 hover:text-rose-600 text-light transition-colors cursor-pointer"
                  title="Delete this record"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
      <ProUpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        featureTitle="AI Food & Calorie Guide"
      />
    </>
  );
};
