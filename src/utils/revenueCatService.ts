import { Capacitor } from '@capacitor/core';
import { Purchases, CustomerInfo, PurchasesOfferings, PRODUCT_CATEGORY, LOG_LEVEL } from '@revenuecat/purchases-capacitor';

// Public Apple RevenueCat API Key (configured via .env VITE_REVENUECAT_APPLE_KEY)
export const REVENUECAT_APPLE_API_KEY = (typeof import.meta !== 'undefined' && import.meta.env ? (import.meta.env.VITE_REVENUECAT_APPLE_KEY as string) : '') || 'appl_CRqwuCsGLkqMBiPHPBXkHTJJMCZ';

// Public Google Play RevenueCat API Key (configured via .env VITE_REVENUECAT_GOOGLE_KEY)
export const REVENUECAT_GOOGLE_API_KEY = (typeof import.meta !== 'undefined' && import.meta.env ? (import.meta.env.VITE_REVENUECAT_GOOGLE_KEY as string) : '') || 'goog_wTxZCzGikLCZkjFvKoCyJyAmjIm';

// Entitlement identifier configured in RevenueCat dashboard
export const PRO_ENTITLEMENT_ID = 'pro';

// Default product / base plan identifiers for Google Play & App Store
export const PRO_MONTHLY_PRODUCT_ID = 'opin_pro_monthly';
export const PRO_MONTHLY_BASE_PLAN_ID = 'monthly-auto-renew';

export interface ResolvedStoreSubscription {
  productId: string;
  priceString: string;
  price: number | null;
  currencyCode: string | null;
  introPriceString: string | null;
  introPrice: number | null;
  introCycles: number | null;
  introPeriodUnit: string | null;
  packageObj?: any;
  storeProduct?: any;
  source: 'offerings' | 'storekit_direct';
}

export interface SubscriptionDetails {
  isActive: boolean;
  expirationDate: string | null;
  productIdentifier: string | null;
  willRenew: boolean;
}

let isInitialized = false;
let initPromise: Promise<boolean> | null = null;

function isSupportedNativeMobilePlatform(): boolean {
  if (!Capacitor.isNativePlatform()) return false;
  const platform = Capacitor.getPlatform();
  return platform === 'ios' || platform === 'android';
}

/**
 * Initializes RevenueCat Purchases SDK on iOS (StoreKit 2) and Android (Google Play Billing).
 * Safe to call concurrently or on Web (gracefully no-ops on Web).
 */
export async function initRevenueCat(appUserId?: string): Promise<boolean> {
  if (!isSupportedNativeMobilePlatform()) {
    return false;
  }

  const platform = Capacitor.getPlatform();
  const apiKey = platform === 'android' ? REVENUECAT_GOOGLE_API_KEY : REVENUECAT_APPLE_API_KEY;

  try {
    if (isInitialized) {
      if (appUserId) {
        await Purchases.logIn({ appUserID: appUserId });
      }
      return true;
    }

    if (initPromise) {
      const ok = await initPromise;
      if (ok && appUserId) {
        await Purchases.logIn({ appUserID: appUserId }).catch(() => {});
      }
      return ok;
    }

    initPromise = (async () => {
      try {
        const configuredRes = await Purchases.isConfigured().catch(() => ({ isConfigured: false }));
        if (!configuredRes?.isConfigured) {
          await Purchases.setLogLevel({ level: LOG_LEVEL.DEBUG });
          await Purchases.configure({
            apiKey,
            appUserID: appUserId || null
          });
        } else if (appUserId) {
          await Purchases.logIn({ appUserID: appUserId });
        }
        isInitialized = true;
        console.log(`RevenueCat initialized successfully for ${platform}.`);
        return true;
      } catch (error) {
        console.warn(`RevenueCat initialization notice (${platform}):`, error);
        return false;
      } finally {
        initPromise = null;
      }
    })();

    return await initPromise;
  } catch (error) {
    console.warn(`RevenueCat initialization notice (${platform}):`, error);
    return false;
  }
}

/**
 * Retrieves the current user's Pro subscription status from RevenueCat (iOS & Android).
 */
export async function checkRevenueCatSubscription(): Promise<SubscriptionDetails> {
  if (!isSupportedNativeMobilePlatform()) {
    return { isActive: false, expirationDate: null, productIdentifier: null, willRenew: false };
  }

  try {
    const customerInfo = await Purchases.getCustomerInfo();
    return parseCustomerInfo(customerInfo.customerInfo);
  } catch (error) {
    console.warn('Could not fetch RevenueCat customer info:', error);
    return { isActive: false, expirationDate: null, productIdentifier: null, willRenew: false };
  }
}

function extractResolvedSubscription(
  storeProduct: any,
  source: 'offerings' | 'storekit_direct',
  packageObj?: any
): ResolvedStoreSubscription {
  const intro = storeProduct?.introPrice || null;
  return {
    productId: storeProduct?.identifier || PRO_MONTHLY_PRODUCT_ID,
    priceString: storeProduct?.priceString || '$9.99',
    price: typeof storeProduct?.price === 'number' ? storeProduct.price : null,
    currencyCode: storeProduct?.currencyCode || null,
    introPriceString: intro?.priceString || null,
    introPrice: typeof intro?.price === 'number' ? intro.price : null,
    introCycles: typeof intro?.cycles === 'number' ? intro.cycles : null,
    introPeriodUnit: intro?.periodUnit || null,
    packageObj,
    storeProduct,
    source
  };
}

function sanitizeStoreError(error: any, platform: string): string {
  const raw = String(error?.message || error || '');
  const storeLabel = platform === 'android' ? 'Google Play' : 'App Store';
  if (!raw || raw.includes('rev.cat') || raw.toLowerCase().includes('offerings') || raw.toLowerCase().includes('configuration')) {
    return `Unable to reach ${storeLabel} billing right now. Please check your internet connection and store account, then try again.`;
  }
  return raw;
}

function hasActiveProEntitlement(info?: CustomerInfo | null): boolean {
  if (!info) return false;
  return Boolean(
    info.entitlements?.active?.[PRO_ENTITLEMENT_ID] ||
    info.entitlements?.active?.['our_pregnancy_pro'] ||
    Object.keys(info.entitlements?.active || {}).length > 0 ||
    (info.activeSubscriptions && info.activeSubscriptions.length > 0)
  );
}

/**
 * Fetches available offerings configured in RevenueCat (App Store Connect & Google Play Console).
 */
export async function getSubscriptionOfferings(): Promise<PurchasesOfferings | null> {
  if (!isSupportedNativeMobilePlatform()) {
    return null;
  }

  try {
    const offerings = await Purchases.getOfferings();
    return offerings;
  } catch (error) {
    console.warn('Could not fetch RevenueCat offerings:', error);
    return null;
  }
}

/**
 * Loads the live subscription product from RevenueCat Offerings with a direct
 * StoreKit / Play Billing `getProducts` fallback so live localized pricing and
 * purchases work even when Offerings metadata is delayed.
 */
export async function fetchProSubscriptionProduct(): Promise<{
  subscription: ResolvedStoreSubscription | null;
  error?: string;
}> {
  if (!isSupportedNativeMobilePlatform()) {
    return { subscription: null, error: 'In-app subscriptions are only available in the iOS and Android apps.' };
  }

  const platform = Capacitor.getPlatform();
  try {
    if (!isInitialized) {
      const initialized = await initRevenueCat();
      if (!initialized || !isInitialized) {
        return {
          subscription: null,
          error: sanitizeStoreError('configuration', platform)
        };
      }
    }

    const attemptLookup = async (): Promise<ResolvedStoreSubscription | null> => {
      // 1. Try RevenueCat Offerings first
      try {
        const offerings = await Purchases.getOfferings();
        const availablePackages = offerings.current?.availablePackages || [];
        const matchedPackage =
          offerings.current?.monthly ||
          availablePackages.find((pkg: any) =>
            pkg?.product?.identifier?.includes(PRO_MONTHLY_PRODUCT_ID) ||
            pkg?.product?.defaultOption?.basePlanId === PRO_MONTHLY_BASE_PLAN_ID ||
            pkg?.identifier === '$rc_monthly'
          ) ||
          availablePackages[0];

        if (matchedPackage?.product) {
          return extractResolvedSubscription(matchedPackage.product, 'offerings', matchedPackage);
        }
      } catch (offeringsErr) {
        console.warn('[RevenueCat] Offerings lookup failed, falling back to direct StoreKit getProducts:', offeringsErr);
      }

      // 2. Fallback: query StoreKit / Play Billing directly for opin_pro_monthly
      try {
        const productQuery =
          platform === 'ios'
            ? { productIdentifiers: [PRO_MONTHLY_PRODUCT_ID] }
            : { productIdentifiers: [PRO_MONTHLY_PRODUCT_ID], type: PRODUCT_CATEGORY.SUBSCRIPTION };
        const { products } = await Purchases.getProducts(productQuery);
        const matchedProduct =
          products?.find((p: any) => p?.identifier === PRO_MONTHLY_PRODUCT_ID || p?.identifier?.includes(PRO_MONTHLY_PRODUCT_ID)) ||
          products?.[0];

        if (matchedProduct) {
          return extractResolvedSubscription(matchedProduct, 'storekit_direct');
        }
      } catch (productsErr) {
        console.warn('[RevenueCat] Direct getProducts lookup failed:', productsErr);
      }

      return null;
    };

    let resolved = await attemptLookup();
    if (!resolved) {
      // Brief pause + single automatic retry to absorb cold-start StoreKit/configure latency
      await new Promise((resolve) => setTimeout(resolve, 1000));
      resolved = await attemptLookup();
    }

    if (resolved) {
      return { subscription: resolved };
    }

    return {
      subscription: null,
      error: 'Unable to load subscription pricing from the store right now. Please tap Retry.'
    };
  } catch (err: any) {
    console.error('[RevenueCat] Unexpected fetchProSubscriptionProduct error:', err);
    return {
      subscription: null,
      error: sanitizeStoreError(err, platform)
    };
  }
}

/**
 * Triggers native In-App Purchase sheet:
 * - iOS: Apple StoreKit 2 / Face ID sheet
 * - Android: Google Play Billing sheet (supports basePlanId & introductory offers)
 */
export async function purchaseProSubscription(resolvedOrPackage?: ResolvedStoreSubscription | any): Promise<{ success: boolean; customerInfo?: CustomerInfo; error?: string }> {
  if (!isSupportedNativeMobilePlatform()) {
    return { success: false, error: 'In-app subscriptions are only available on the iOS and Android mobile apps.' };
  }

  const platform = Capacitor.getPlatform();
  const apiKey = platform === 'android' ? REVENUECAT_GOOGLE_API_KEY : REVENUECAT_APPLE_API_KEY;

  try {
    if (!isInitialized) {
      const initialized = await initRevenueCat();
      if (!initialized || !isInitialized) {
        if (!apiKey || apiKey.includes('ProdKey')) {
          return {
            success: false,
            error: `Store billing key is not configured for this build.`
          };
        }
        return {
          success: false,
          error: sanitizeStoreError('configuration', platform)
        };
      }
    }

    let result;
    if (resolvedOrPackage?.packageObj) {
      result = await Purchases.purchasePackage({ aPackage: resolvedOrPackage.packageObj });
    } else if (resolvedOrPackage?.storeProduct) {
      result = await Purchases.purchaseStoreProduct({ product: resolvedOrPackage.storeProduct });
    } else if (resolvedOrPackage && resolvedOrPackage.identifier && resolvedOrPackage.product) {
      result = await Purchases.purchasePackage({ aPackage: resolvedOrPackage });
    } else {
      const { subscription, error } = await fetchProSubscriptionProduct();
      if (!subscription) {
        return { success: false, error: error || sanitizeStoreError('configuration', platform) };
      }
      if (subscription.packageObj) {
        result = await Purchases.purchasePackage({ aPackage: subscription.packageObj });
      } else if (subscription.storeProduct) {
        result = await Purchases.purchaseStoreProduct({ product: subscription.storeProduct });
      } else {
        return { success: false, error: sanitizeStoreError('configuration', platform) };
      }
    }

    const isPro = hasActiveProEntitlement(result.customerInfo);
    return { success: isPro, customerInfo: result.customerInfo };
  } catch (error: any) {
    if (error?.userCancelled) {
      return { success: false, error: 'User cancelled transaction.' };
    }
    console.error(`${platform === 'android' ? 'Google Play' : 'Apple'} purchase failed:`, error);
    return { success: false, error: sanitizeStoreError(error, platform) };
  }
}

/**
 * Restores previous App Store or Google Play purchases for the current store account.
 */
export async function restorePurchases(): Promise<{ success: boolean; isActive: boolean; error?: string }> {
  if (!isSupportedNativeMobilePlatform()) {
    return { success: false, isActive: false, error: 'Restore purchases is only available on iOS and Android.' };
  }

  const platform = Capacitor.getPlatform();

  try {
    if (!isInitialized) {
      await initRevenueCat();
    }

    const result = await Purchases.restorePurchases();
    const isPro = hasActiveProEntitlement(result.customerInfo);
    return { success: true, isActive: isPro };
  } catch (error: any) {
    console.error(`${platform === 'android' ? 'Google Play' : 'Apple'} restore purchases failed:`, error);
    return { success: false, isActive: false, error: sanitizeStoreError(error, platform) };
  }
}

// Backwards-compatible alias
export const restoreApplePurchases = restorePurchases;

function parseCustomerInfo(info: CustomerInfo): SubscriptionDetails {
  const entitlement =
    info.entitlements.active[PRO_ENTITLEMENT_ID] ||
    info.entitlements.active['our_pregnancy_pro'] ||
    (Object.keys(info.entitlements.active).length > 0 ? info.entitlements.active[Object.keys(info.entitlements.active)[0]] : undefined);
  if (entitlement) {
    return {
      isActive: true,
      expirationDate: entitlement.expirationDate || null,
      productIdentifier: entitlement.productIdentifier,
      willRenew: entitlement.willRenew
    };
  }
  if (info.activeSubscriptions && info.activeSubscriptions.length > 0) {
    return {
      isActive: true,
      expirationDate: null,
      productIdentifier: info.activeSubscriptions[0],
      willRenew: true
    };
  }
  return {
    isActive: false,
    expirationDate: null,
    productIdentifier: null,
    willRenew: false
  };
}
