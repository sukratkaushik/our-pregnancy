# iOS App Store Compliance Playbook & Rejection Post-Mortem

This document captures the full App Store Connect rejection history for **Our Pregnancy (`in.ourpregnancy.bloom`)** and establishes a reusable **10-Point iOS Pre-Submission Compliance Gate** for **all current and future iOS applications** shipped from this workspace.

---

## Part 1 — Rejection History & Post-Mortem (`Our Pregnancy`, Builds 1–17)

| Submission / Build | Apple Guideline | Exact Issue Found | Root Cause in Code / Connect | Fix Implemented (`v1.1.6`, Build `17`) |
| --- | --- | --- | --- | --- |
| Earlier Build (`1.1.3`) | **5.1.1(ix)** (Health Services / Organization) | App looked like a clinical EHR/ABDM portal rather than a personal wellness journal. | Legacy clinical/EHR/FHIR/ABDM wording in UI & metadata. | Scoped app clearly as an educational pregnancy milestone journal & planner; **Apple dropped 5.1.1(ix)** in subsequent review. |
| `cbf5f07a...` / `1.1.3 (14)` | **1.4.1** (Safety: Physical Harm — Medical Information) | Health guidance, AI Q&A, food scanner & calculators cited ACOG/FOGSI without clickable external links or clear non-medical disclaimers. | UI showed `"Clinical Food Intelligence"`, `"Reveal Medical Truth"`, `"Evidence-based clinical guidance"`, fake schedule dates (`Cloudnine Hospital`), fake triage phone (`+91 98765 43210`), `secondaryCategory: MEDICAL`, and an ASC Description containing *only* billing terms. | Built `src/data/medicalCitations.ts` (HTTP-200 verified URLs for ACOG, WHO, NHS, RCOG, ICMR-NIN), added `<ClinicalDisclaimer>` & `<MedicalSourcesCard>` across all screens + AI bubbles, rewrote ASC Description with medical disclaimers & clickable links, changed `secondaryCategory` to `LIFESTYLE`, updated `Info.plist`, and removed fake clinic/phone strings. |
| `cbf5f07a...` / `1.1.3 (14)` | **2.1(b)** (App Completeness — IAP Failure) & **3.1.2** (Subscriptions) | Tapping Subscribe dumped a red RevenueCat configuration URL (`rev.cat/why-are-offerings-empty`) and Paywall header clipped on iPad; reviewer account had Admin badge; Paid Apps/Offerings were brittle. | `admin2@example.com` (Apple's demo login) was in `ADMIN_EMAILS`, stale duplicate product `prod70ecd8fa6c` (`opin_pro_monthly:monthly`) existed in RevenueCat, `revenueCatService.ts` had no `getProducts()` StoreKit fallback, `MobileShell.tsx` locked `overflow-hidden` on `askourpregnancy`, and Paywall lacked post-intro renewal (`$9.99/mo`) text. | Removed demo email from `ADMIN_EMAILS`, archived `prod70ecd8fa6c`, added direct StoreKit `Purchases.getProducts(['opin_pro_monthly'])` + `purchaseStoreProduct()` fallback, sanitized UI error strings with a Retry button, gated iPad `overflow-hidden` on Pro access, and added full Guideline 3.1.2(c) intro (`$2.99/mo` 12 mo) + renewal (`$9.99/mo`) disclosures + Apple Standard EULA (`stdeula`). |

---

## Part 2 — Reusable 10-Point iOS Pre-Submission Compliance Gate

Run through every item below before uploading **any future iOS app or release** to App Store Connect:

### 1. Medical, Wellness & Health Disclaimers + Verified Citations (Guideline 1.4.1)
- [ ] Every health/wellness/fitness/nutrition screen, calculator, and AI assistant displays a visible disclaimer containing Apple's required core phrasing: *"Always seek a doctor’s or other qualified healthcare provider’s advice in addition to using this app and before making any medical decisions."*
- [ ] Every medical statistic, week-by-week fetal/health reference, screening window, or dietary rule has a **live, clickable external link** (`target="_blank" rel="noopener noreferrer"`) to a recognized primary source (ACOG, WHO, NHS, RCOG, CDC, NIH, ICMR-NIN).
- [ ] Run `curl -sIL` against **100% of external URLs** in code and metadata to prove every URL returns HTTP `200` (zero `404` or dead links).
- [ ] Eliminate pseudo-clinical UI branding (`Clinical AI`, `Clinical Protocol`, `Medical Truth`, `Diagnostic`, `HIPAA Aligned`) unless the app is a regulated medical device submitted under an organization's clinical compliance dossier.
- [ ] Confirm App Store Connect categories fit the real user experience (e.g., `HEALTH_AND_FITNESS` + `LIFESTYLE`, rather than `MEDICAL`, for personal wellness/tracking apps).

### 2. In-App Purchases, RevenueCat & Subscriptions (Guidelines 2.1(b) & 3.1.2)
- [ ] **Paid Apps Agreement**: Confirm **App Store Connect -> Business -> Agreements -> Paid Apps** is **Active** (with Tax & Banking completed). StoreKit returns zero products to testers and reviewers otherwise.
- [ ] **RevenueCat Credentials**: Configure **both** the **In-App Purchase Key (.p8)** AND the **App Store Connect API Key (.p8)** in RevenueCat for every iOS app.
- [ ] **Product Hygiene**: Confirm exact 1:1 match of Product IDs (`opin_pro_monthly`) across Xcode `.storekit`, App Store Connect, RevenueCat Products, Offerings (`default`), and Entitlements (`pro`), with no orphaned/stale product IDs.
- [ ] **Direct StoreKit Fallback**: Always wrap `Purchases.getOfferings()` with a fallback to `Purchases.getProducts({ productIdentifiers: [...], type: PRODUCT_CATEGORY.SUBSCRIPTION })` and `Purchases.purchaseStoreProduct()`, displaying live localized `priceString` and `introPrice`.
- [ ] **Clean Error UX**: Never render raw SDK troubleshooting URLs (such as `https://rev.cat/...`) in user-facing alert banners; show a clear message and a **Retry** button.
- [ ] **Guideline 3.1.2 Disclosures**: Paywalls and App Store descriptions must clearly state the billed amount, introductory duration AND post-intro regular renewal price, auto-renewal cancellation window (*"at least 24 hours before the end of the current period"*), Apple Standard EULA (`https://www.apple.com/legal/internet-services/itunes/dev/stdeula/`), Privacy Policy link, and a working **Restore Purchases** button.

### 3. Reviewer Demo Account Hygiene (Guideline 2.1)
- [ ] **Never** place the Apple App Review demo account email inside `ADMIN_EMAILS`, test VIP allowlists, or auto-unlocked Pro flags.
- [ ] Log in with the exact demo credentials provided in App Review Details on a fresh install and verify the demo user encounters the normal unprivileged user & paywall flow.

### 4. iPad & Multi-Screen Layout QA (Guideline 2.1(a))
- [ ] Even when building mobile-first, inspect every paywall, onboarding modal, consent sheet, and tabbed view at **iPad portrait & landscape** viewport widths before submitting.
- [ ] Never apply `overflow-hidden` to a scroll container that may host a Paywall or upsell card instead of an interior fixed-height chat view.

### 5. Zero External Payment Leakage on iOS (Guideline 3.1.1)
- [ ] Confirm Stripe, Razorpay, PayU, or web checkout links/modals/routes are strictly disabled when `Capacitor.getPlatform() === 'ios'` (and redirect iOS native sessions away from `/checkout`, `/payment`, or `/upgrade`).

### 6. Authentication & Permanent Account Deletion (Guidelines 4.8 & 5.1.1(v))
- [ ] Because third-party sign-in (Google Login) is offered, **Sign in with Apple** (`ASAuthorizationController` / `signInWithApple`) must remain equally prominent on all auth surfaces and functional on native iOS.
- [ ] Because account creation is supported, an immediate, permanent **in-app Delete Account** option (removing Auth + user database records) must be easily reachable in Profile/Settings.

### 7. Privacy Policy, Third-Party AI Consent & `Info.plist` (Guidelines 5.1.1 & 5.1.2)
- [ ] Display an explicit opt-in consent dialog before sending user text/images to third-party AI APIs (e.g., Google Gemini), accurately stating what is sent and never claiming unverified regulatory certifications (`HIPAA`, `CDSCO`).
- [ ] Ensure `privacyPolicyUrl` in App Store Connect uses a clean canonical HTTPS URL (`https://ourpregnancy.in/privacy`, no `#/` hash fragment) returning HTTP `200`.
- [ ] Verify `ios/App/App/Info.plist` contains specific, non-exaggerated `NS*UsageDescription` strings for every capability/plugin (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSFaceIDUsageDescription`, `NSHealthShareUsageDescription`, `NSHealthUpdateUsageDescription`, `NSMicrophoneUsageDescription`, `NSSpeechRecognitionUsageDescription`).
- [ ] Keep Apple Privacy Manifest (`PrivacyInfo.xcprivacy`) up to date whenever native SDKs declare Required Reason APIs or tracking domains.
- [ ] Remove any hardcoded placeholder phone numbers (`tel:+9198765...`) or fictional clinic/schedule rows across the app.

### 8. Government & Institutional Non-Affiliation (Guideline 5.2 / Misleading Claims)
- [ ] Whenever displaying public welfare schemes, tax benefits, or government programs, show a prominent **Independent Information Notice** stating no affiliation or endorsement and linking directly to official `.gov` / `.gov.in` portals.

### 9. App Store Connect Metadata Sync Before Submission
- [ ] Before pressing Submit, verify via App Store Connect API or dashboard:
  - `versionString` matches the uploaded build (`CFBundleShortVersionString`).
  - `description` includes clear feature summary, **Medical Disclaimer**, **Verified Sources URLs**, **Subscription Terms**, **EULA**, and **Privacy Policy**.
  - `promotionalText` avoids unsubstantiated medical/encryption claims.
  - `secondaryCategory` and `ageRatingDeclaration` (`medicalOrTreatmentInformation`, `healthOrWellnessTopics`) match current app features.
  - `appStoreReviewDetail.notes` is updated for the *current* build number (never leave stale notes referencing an older build!).
  - Subscription review screenshot (`IAP_REVIEW_SCREENSHOT`), 175-territory pricing, and intro offers are complete and `READY_TO_SUBMIT`.

### 10. Automated Pre-Flight & Physical TestFlight Smoke Test
- [ ] Run TypeScript check (`npm run lint`) and production build (`npm run build`).
- [ ] Audit compiled `assets/*.js` across `dist/`, `ios/`, and `android/` with `grep` to confirm zero forbidden brand/clinical/placeholder strings and confirm required disclaimers, verified source URLs, and `stdeula` / `getProducts` symbols exist.
- [ ] Install the exact uploaded **TestFlight build** on a physical iPhone/iPad, log in as the reviewer demo user, test medical links + camera/photo prompts + Sign in with Apple + StoreKit sandbox purchase sheet end-to-end **before clicking Submit for Review**.
