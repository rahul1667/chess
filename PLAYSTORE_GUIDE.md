# RoyalChess — Play Store Upload & Update Guide (Hinglish)

Is folder (`chess-app`) me Play Store publish karne ke liye saari files ready hain.

## Folder Structure
- `index.html`, `styles.css`, `engine.js`, `pieces.js`, `app.js` — Main chess game files
- `manifest.json`, `sw.js` — Offline PWA support
- `package.json`, `capacitor.config.json` — Android Capacitor config
- `scripts/sync-www.mjs` — Web files ko `www/` me copy karne ka script
- `scripts/test-engine.mjs` — Chess rules automated check
- `www/` — Latest synced web build (Android Studio yahi bundle use karega)
- `privacy-policy.html` — Play Store privacy policy page (apna email update karein!)
- `PLAYSTORE_LISTING.md` — Copy-paste description, Data Safety & form answers
- `playstore-assets/` — App Icon (`512x512`) aur Feature Graphic (`1024x500`)

---

## Step 1: First-Time Setup (Sirf ek baar)
1. **Android Studio** install karein (Windows ke liye official site se).
2. **`capacitor.config.json`** me `appId` ko apna unique package name bana dein:
   ```json
   "appId": "com.aapkanaam.royalchess"
   ```
   *(Ek baar Play Store par upload hone ke baad `appId` kabhi change nahi hota!)*
3. **`privacy-policy.html`** me `support@yourname.com` ko apne real email se replace karein aur free **GitHub Pages** / Netlify par host karein.
4. PowerShell me **`C:\Users\chand\.gemini\antigravity\scratch\chess-app`** folder kholkar run karein:
   ```powershell
   npm install
   npm run test:engine
   npm run cap:add
   npm run cap:open
   ```
   Isse Android Studio me aapka **`RoyalChess`** project khul jayega!

---

## Step 2: Signed `.aab` File Banayein (Upload ke liye)
Android Studio ke andar:
1. **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**
2. **Create new...** par click karke `.jks` keystore file banayein.
   - **IMPORTANT:** `.jks` file + Store Password + Key Alias + Key Password ko safe backup (Google Drive) me zaroor rakhein!
3. Build Variant: **release** select karein aur **Create** dabayein.
4. File ban jayegi: `android/app/release/app-release.aab`

---

## Step 3: Google Play Console Upload
1. **Google Play Console** account (`$25` one-time fee) aur ID verify karein.
2. **Create App** → `RoyalChess: Classic Chess` → `PLAYSTORE_LISTING.md` se descriptions, icon, feature graphic aur screenshots upload karein.
3. **Naya Personal Account Rule:** Public launch (Production) se pehle kam se kam **12 testers ko 14 din continuously** Closed Testing me opt-in rakhna zaroori hai.
4. 14 din poore hone par **Production Access** ke liye apply karein → approve hote hi app Play Store par live!

---

## Step 4: Time-to-Time Update Kaise Karein?
Jab bhi naya feature ya bug fix add karein:
1. Main chess files (`app.js`, `styles.css`, `engine.js`, etc.) edit karein.
2. Engine test chalayein:
   ```powershell
   npm run test:engine
   ```
3. **`android/app/build.gradle`** me version number badhayein:
   ```gradle
   versionCode 2       // har update me +1 (1 -> 2 -> 3...)
   versionName "1.1.0" // users ko dikhne wala version
   ```
4. Web files ko Android project me sync karein:
   ```powershell
   npm run cap:sync
   ```
5. Android Studio me **same `.jks` keystore** ke saath naya signed **`.aab`** banayein (`npm run cap:open`).
6. Play Console → **Production → Create new release** → naya `.aab` upload → *"What's new"* likhein → **Start rollout**!
