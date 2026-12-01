import React from 'react';
import { ApplePaywallModal } from './ApplePaywallModal';
import { isNativeApp } from '../utils/nativeBridge';

const CrossPlatformUpgradeModal = !__NATIVE_MOBILE__
  ? React.lazy(() => import('./CrossPlatformUpgradeModal').then(m => ({ default: m.CrossPlatformUpgradeModal })))
  : (() => null);

interface ProUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  featureTitle?: string;
}

/**
 * Unified upgrade modal that opens the native Apple/Google StoreKit paywall on mobile
 * and falls back to the web cross-platform upgrade modal on desktop web builds.
 */
export const ProUpgradeModal: React.FC<ProUpgradeModalProps> = ({
  isOpen,
  onClose,
  featureTitle = 'Our Pregnancy Pro'
}) => {
  if (__NATIVE_MOBILE__ || isNativeApp()) {
    return (
      <ApplePaywallModal
        isOpen={isOpen}
        onClose={onClose}
        featureTitle={featureTitle}
      />
    );
  }

  return (
    <React.Suspense fallback={null}>
      <CrossPlatformUpgradeModal isOpen={isOpen} onClose={onClose} />
    </React.Suspense>
  );
};
