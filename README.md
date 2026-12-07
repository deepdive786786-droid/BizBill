# BizBill — Android billing app starter

This is a working local-first MVP foundation for Android/web. It includes:
- Product catalogue and stock counts
- Simple POS cart, discount and sales history
- IndexedDB local persistence (works offline after first load)
- English, Tamil and Sinhala interface strings
- 58mm / 80mm thermal receipt print layout and A4 browser-print-to-PDF layout
- Optional Firebase email/password authentication and manual Firestore sync

## Important current limitations
This is a starter/MVP, not a finished accounting or tax-compliant POS product.
- Firebase cloud sync is manual and basic; it is not conflict-safe multi-device sync.
- Firestore security rules, account deletion, password reset, data export/import and automated backups still need implementation.
- Premium screen is a placeholder. No payment is charged and Google Play Billing is not integrated.
- PDF is created through Android/Chrome print dialog: choose “Save as PDF”.
- Thermal printing depends on Android print service or a compatible printer app; Bluetooth ESC/POS direct printing is not implemented.
- Barcode scanner, supplier/purchase module, employee roles, branch management, tax rules and full profit accounting are future work.
- The initial app must be loaded once online for web assets/fonts; after packaging, the app shell is bundled.

## Run/build prerequisites
A computer is normally needed for native Android builds. Since the owner only has an Android phone, use a browser-based cloud development environment or GitHub Actions. Availability and free quotas can change; no third-party free build service is guaranteed.

### Local web preview
1. Install Node.js 20+ in a development environment.
2. `npm install`
3. Copy `.env.example` to `.env` and fill Firebase web app config if cloud features are wanted.
4. `npm run dev`

### Firebase setup
1. Create a Firebase project at https://console.firebase.google.com/
2. Add a Web App and copy its config values into `.env`.
3. Enable Authentication > Email/Password.
4. Create Firestore Database.
5. Start with rules that require an authenticated user to access only their own `/users/{uid}/...` documents. Do not deploy permissive test rules.
6. For production, add App Check, robust rules, backup/export, and sync conflict handling.

### Android packaging (requires a cloud Linux/Windows build runner)
1. `npm install`
2. `npm run build`
3. `npx cap add android`
4. `npx cap sync android`
5. Build an Android App Bundle (AAB) using Android Gradle tooling.
6. Sign the release AAB with a private upload key and upload to Play Console.

App ID: `com.bizbill.app`. Choose the final Play Store package ID carefully; changing it after release means publishing a different app.

## GitHub Actions build
The included `.github/workflows/android-build.yml` creates an **unsigned** release AAB artifact when pushed to `main` or manually started from the Actions tab. An unsigned AAB is not ready for Play Store upload; configure Android signing securely with GitHub Actions secrets and sign the bundle before release. Never upload your keystore or passwords into public repository files.

The included `firestore.rules` restricts each signed-in account to its own `/users/{uid}/...` data. Deploy these rules in Firebase Console before enabling cloud sync.
