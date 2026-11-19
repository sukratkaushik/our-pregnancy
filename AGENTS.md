# AI Studio Agent Instructions

These instructions define how the AI shouldn behave while updating the Bloom project.

## Development Workflow Rules

1. **Routing and Refreshes**: The app now utilizes hash-based routing. The root URL (`/` or `#/`) will always return the Landing Page by default. Inside the app, users reside at `/#dashboard`.
2. **Post-Update Navigation**: After making a code edit where the preview iframe refreshes, the app will correctly land back on the beautiful generic Landing Page because hot module reloading natively drops hashes.
3. Whenever the user is set up and logged in, the Landing Page will seamlessly adapt to show a "Go to Dashboard" / "Open Dashboard" button instead of the Google sign-in button.
4. **Logo Protection**: Never overwrite, regenerate, or modify `public/logo.png` or any files in `branding/logos/`. The logo is finalized.
5. **Sentry Initialization**: Never uncomment or re-enable the Sentry initialization in `src/main.tsx` — the DSN is a placeholder.
6. **APK Distribution & Sync**: Whenever compiling a new Android APK, always place/replace the latest APK file in:
   - Project root: `/Users/D067208/gitclones/Project_Bloom/OurPregnancy.apk`
   - Synced Google Drive: `/Users/D067208/Library/CloudStorage/GoogleDrive-admin@example.com/My Drive/Trial Projects/OurPregnancy.apk`
7. **Brand Name Rule (Strict)**: Never use the word "Bloom" in any public-facing visibility (UI text, store listings, marketing copy, descriptions, or assets). "Bloom" is strictly an internal project code name; the public brand name is exclusively **"Our Pregnancy"** (or **OPIN**).
8. **iOS App Store Compliance Pre-Flight Gate (Mandatory)**: Before building, syncing, or submitting any iOS update to TestFlight or App Store Connect, strictly follow every requirement in `docs/IOS_APP_STORE_COMPLIANCE_CHECKLIST.md` — including Guideline 1.4.1 medical disclaimers ("always seek a doctor’s or midwife’s advice in addition to using this app and before making any medical decisions") with HTTP-200 verified citations, Guideline 2.1(b)/3.1.2 StoreKit fallback (`Purchases.getProducts`) + intro/auto-renewal/EULA disclosures, demo account hygiene (never put reviewer accounts in `ADMIN_EMAILS`), iPad scroll layout checks, and updated App Store Connect metadata & App Review notes.


