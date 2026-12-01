import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export interface IosMonetizationConfig {
  isIosPaywallActive: boolean;
  isAndroidPaywallActive: boolean;
  introPriceUsd: number;
  regularPriceUsd: number;
  discountPercentage: number;
  dailyFoodScanLimit: number;
  dailyAiChatLimit: number;
  dailyReportLimit: number;
}

export type MobileMonetizationConfig = IosMonetizationConfig;

const BASE_STORE_CONFIG = {
  introPriceUsd: 2.99,
  regularPriceUsd: 9.99,
  discountPercentage: 70,
  dailyFoodScanLimit: 25,
  dailyAiChatLimit: 60,
  dailyReportLimit: 10
};

export const DEFAULT_IOS_CONFIG: IosMonetizationConfig = !(typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__)
  ? {
      isIosPaywallActive: true,
      isAndroidPaywallActive: true,
      ...BASE_STORE_CONFIG
    }
  : ({ ...BASE_STORE_CONFIG } as IosMonetizationConfig);

const LOCAL_STORAGE_KEY = 'opin_ios_monetization_config';

/**
 * Reads the latest monetization config (local storage fast-path on Web, fixed defaults on native).
 */
export function getLocalMonetizationConfig(): IosMonetizationConfig {
  if (typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__) {
    return { ...BASE_STORE_CONFIG } as IosMonetizationConfig;
  }
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_IOS_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // fallback
  }
  return DEFAULT_IOS_CONFIG;
}

/**
 * Saves monetization configuration locally and broadcasts change event (Web Admin only).
 */
export function saveLocalMonetizationConfig(config: Partial<IosMonetizationConfig>): IosMonetizationConfig {
  const current = getLocalMonetizationConfig();
  const updated = { ...current, ...config };
  if (!(typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__)) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('opin_monetization_changed', { detail: updated }));
    } catch (err) {
      console.warn('Could not save local monetization config:', err);
    }
  }
  return updated;
}

/**
 * Syncs monetization config to Firestore (Web Admin only).
 */
export async function syncMonetizationConfigToCloud(config: IosMonetizationConfig): Promise<boolean> {
  if (typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__) {
    return false;
  }
  saveLocalMonetizationConfig(config);
  try {
    const configRef = doc(db, 'system_config', 'ios_pricing');
    await setDoc(configRef, {
      ...config,
      updatedAt: Date.now()
    }, { merge: true });
    return true;
  } catch (err) {
    console.warn('Could not sync monetization config to Firestore (falling back to local):', err);
    return false;
  }
}

/**
 * Loads monetization config from Firestore with fallback to local defaults (Web Admin only).
 */
export async function loadMonetizationConfigFromCloud(): Promise<IosMonetizationConfig> {
  if (typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__) {
    return { ...BASE_STORE_CONFIG } as IosMonetizationConfig;
  }
  try {
    const configRef = doc(db, 'system_config', 'ios_pricing');
    const snap = await getDoc(configRef);
    if (snap.exists()) {
      const data = snap.data() as Partial<IosMonetizationConfig>;
      const merged = { ...DEFAULT_IOS_CONFIG, ...data };
      saveLocalMonetizationConfig(merged);
      return merged;
    }
  } catch (err) {
    // Graceful fallback
  }
  return getLocalMonetizationConfig();
}

/**
 * Single source of truth for Pro feature access across Web, iOS, and Android.
 */
export function hasProAccess(state?: { isAdmin?: boolean; isPremium?: boolean; planTier?: string } | null): boolean {
  if (!state) return false;
  if (!(typeof __NATIVE_MOBILE__ !== 'undefined' && __NATIVE_MOBILE__) && state.isAdmin) {
    return true;
  }
  return Boolean(state.isPremium || state.planTier === 'premium' || state.planTier === 'standard');
}
