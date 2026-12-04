# WattWise — Smart Electricity Bill & Slab Simulator

A frontend-only electricity estimate and energy-awareness dashboard designed for an Indian household use case.

## Features
- Progressive slab-based billing engine (lowest slab upward).
- Editable appliance inventory with real-time daily/monthly kWh estimates.
- Configurable demo tariff data for six states.
- Fixed charges, additional charges and configurable electricity-duty basis.
- Bill breakdown and slab consumption visualization.
- What-if appliance usage simulator, saved scenarios and comparisons.
- Seasonal usage presets with confirmation before replacing current hours.
- Simulated monthly consumption chart, appliance ranking and data-based recommendation.
- Shareable URL state, LocalStorage persistence and light/dark themes.
- Responsive desktop, tablet and mobile layout.

## Run locally
Because the app loads JSON using `fetch()` and uses JavaScript ES modules, run it through a local web server rather than opening `index.html` as a `file://` URL.

### Option 1: VS Code
1. Open the `wattwise` folder in VS Code.
2. Install the **Live Server** extension if needed.
3. Right-click `index.html` → **Open with Live Server**.

### Option 2: Python
From the project folder:
```bash
python -m http.server 5500
```
Open `http://localhost:5500`.

## Deploy to GitHub Pages
1. Create a GitHub repository and upload the contents of this folder.
2. In repository **Settings → Pages**, choose deploy from the `main` branch and `/ (root)`.
3. Save and open the published URL. Keep the folder structure unchanged.

## Tariff data format
Edit `data/tariffs.json`. Each tariff has:
- `fixedCharge`: monthly fixed charge in rupees.
- `duty`: `{ "type": "percent_energy" | "percent_total", "value": number }`.
- `otherCharges`: fixed additional demo charges.
- `slabs`: progressive thresholds. `upto` is the cumulative upper boundary; the last slab uses `null` for unlimited units.

**Important:** All included rates are fictional mock/demo values. They are not official current tariffs and should not be used to predict an actual utility bill.

## Calculation model
- Daily appliance units = `(watts × quantity × hours/day) / 1000`
- Monthly appliance units = `daily units × billing days`
- Energy charges are calculated progressively by slab.
- Total estimate = energy + fixed + configured other charges + duty.

## Notes / limitations
- This is a frontend educational simulator, not a utility billing system.
- It models a simplified tariff structure. Actual Indian electricity bills may include time-of-day rates, subsidies, fuel adjustments, meter rent, minimum billing, taxes, sanctioned-load charges, rounding rules and other DISCOM-specific provisions.
- Monthly chart data is simulated from the current estimate and is labelled as such.
- Appliance cost ranking apportions progressive energy charges using each appliance's estimated units in isolation; it is a comparative estimate, not a utility sub-meter reading.
- Share links encode appliance configuration and tariff selection in the URL hash. They do not include personal information.
- External assets: Google Fonts and Lucide icon CDN. Core app logic is local.

## Suggested demo flow for judges
1. Select a household profile and West Bengal demo tariff.
2. Adjust AC hours and show the live dashboard update.
3. Open **Bill breakdown** and explain progressive slab allocation.
4. Open **What-if simulator**, reduce AC usage, save a scenario and compare.
5. Switch to **Energy-saving tips** and apply a seasonal preset.
6. Toggle dark mode and copy a share link.

---

# Firebase edition

WattWise now has accounts and cloud sync. Appliances, saved scenarios, theme, billing days and tariff choice are stored per user in Cloud Firestore. Without Firebase keys the dashboard still runs, saves to this browser only, and says so on screen.

## Pages
`index.html` (landing) · `register.html` · `login.html` (email/password, Google, password reset) · `dashboard.html` (the app; redirects to login when signed out).

## Firebase setup (about 5 minutes)
1. Create a project at https://console.firebase.google.com.
2. **Build → Authentication → Get started**; enable **Email/Password** and **Google**.
3. **Build → Firestore Database → Create database** (production mode).
4. **Project settings → Your apps → Web (</>)**; copy the config into `js/firebase/firebase-config.js`.
5. **Authentication → Settings → Authorized domains**: add `localhost` and your hosting domain.
6. Deploy the rules: `npm i -g firebase-tools && firebase login && firebase use --add && firebase deploy --only firestore:rules`.

## Data model
```
users/{uid}                      name, email, photoURL, createdAt
users/{uid}/appliances/{id}      name, watts, qty, hours, icon, updatedAt
users/{uid}/scenarios/{id}       name, hours{applianceId: h}, units, total, updatedAt
users/{uid}/preferences/settings theme, preferredState (tariff id), billingDays, profile, season
users/{uid}/billHistory/{id}     reserved, rules in place, no UI yet
tariffs/{id}                     reserved: signed-in read, admin-only write
admins/{uid}                     create manually in console to grant admin
```
Field names `watts`, `qty`, `hours` match the original prototype.

## Security
`firestore.rules` restricts each user to their own `users/{uid}` tree, validates appliance fields, and allows tariff writes only for uids listed in `/admins`. The Firebase web config is public by design; never commit service-account files (git-ignored).

## Run and deploy
Serve over HTTP (`python -m http.server 5500`), then `firebase deploy --only hosting` (or any static host).

## Features
- **Calculator, appliances, What-if simulator, tips**: the original prototype features, kept.
- **Bill history**: save estimated bills (inputs + tariff snapshot, immutable), filter by month, compare with the current estimate, print or save as PDF, delete.
- **Actual vs estimated**: record real bills (month, date, units, amount, note) and compare with the saved estimate for that month (or the current estimate); rule-based reasons for the gap.
- **Budget & alerts**: monthly budget, max units and target units; alerts for exceeded limits, nearing the next slab, and a 20% jump versus your last saved estimate. The top-bar pill shows the alert count.
- **Charts and forecast**: Chart.js trend of saved bills; forecast = average of last 3 saved bills, labelled an estimate.
- **Recommendations**: transparent rules (AC, water heater, non-LED lighting, refrigerator, dominant appliance) with savings calculated on your tariff.
- **Account**: email verification, profile name, theme, tariff, billing days, CSV export, full account and data deletion (re-authentication required).
- **Help & about**: FAQ, privacy summary, feedback form (stored in `feedback`, readable only in the console).

Firestore additions: `billHistory` docs carry `kind: "actual"` for real bills; `preferences/settings` includes `budget`; `feedback/{id}` is create-only.

## Households, tariffs, sharing, photo, benchmark, App Check

**Households.** Each household has its own appliances, scenarios and type, stored at `users/{uid}/households/{id}`. Switch from the top bar; add, rename and delete under Profile & households (max 8). Accounts from earlier versions are migrated automatically on first load.

**Admin tariff editor.** In the Firebase console, create a document `admins/{your-uid}` (any fields; your uid is under Authentication → Users). Reload the app: a *Tariff management* item appears. Tariffs you save go to `tariffs/{id}`, override bundled demo tariffs with the same ID, and apply to every user. A tariff marked **Official, verified** must have an https source URL. Rules, not the UI, enforce admin-only writes. Only mark a tariff verified after checking it against the distribution company's published tariff order.

**Shareable links.** *Share link* on a saved bill creates `shared/{randomId}`: only units, charges, days and tariff name/status (no name, email or appliances). Anyone with the link can open `share.html?id=…`; nobody can list shared documents. Revoke from Bill history → Shared links.

**Profile photo.** Cropped to 160×160 JPEG in the browser and stored on your profile document (about 10 KB). No external service needed.

**Benchmark.** Budget & alerts compares your monthly estimate with `data/benchmarks.json`. Those ranges are **illustrative guide values, not official statistics**; replace them with figures from a source you trust.

**App Check (optional).**
1. Firebase console → App Check → register your web app with **reCAPTCHA v3**; paste the *site key* into `APP_CHECK_SITE_KEY` in `js/firebase/firebase-config.js`.
2. For `localhost`, open the app once and copy the debug token printed in the browser console into App Check → Manage debug tokens.
3. Check that requests succeed, then turn on **Enforce** for Cloud Firestore and Authentication. Enforce only after step 3, or the app will stop working.

## Data model (current)
```
users/{uid}                      name, email, photoData, createdAt
users/{uid}/households/{id}      name, type, appliances[], scenarios[]
users/{uid}/preferences/settings theme, preferredState, billingDays, profile, season, budget, activeHousehold
users/{uid}/billHistory/{id}     estimated bills (inputs + tariff snapshot) and kind:"actual" bills; immutable
shared/{id}                      public read-by-id snapshot of one estimate
tariffs/{id}                     admin-managed tariffs
admins/{uid}                     created manually in the console
feedback/{id}                    create-only
```
Deploy the rules again after updating: `firebase deploy --only firestore:rules`.

## Testing checklist (do after adding your Firebase keys)
1. Register accounts A and B; confirm the verification email arrives.
2. As A: add, edit, delete an appliance; reload; sign out and in; data is still there.
3. Add a second household, add an appliance, switch back and forth, reload.
4. Save an estimated bill, record an actual bill for the same month, check the comparison, export CSV.
5. Set a budget below the estimate; the alert pill appears.
6. Share a bill, open the link in a private window, then revoke it and reload the link.
7. As B: confirm none of A's data is visible. In the Rules Playground, read `/users/<A's uid>/billHistory/x` as B (must be denied).
8. Create `admins/<A's uid>`, add a tariff, confirm it appears for B; confirm B cannot write `tariffs/x` in the Rules Playground.
9. Upload a profile photo; delete account B and confirm its data is gone.
10. Phone-width layout, dark mode, print a saved bill to PDF.

## What was tested here
An automated browser run (Playwright) drove the app on desktop and phone widths against an in-memory stand-in for Firebase: households, saving and reloading data, bills, share links, actual-vs-estimate, budget alerts, admin tariff save and validation, photo upload, every page, and horizontal overflow. 26 checks passed with no console errors. **This did not exercise real Firebase, real authentication, or your Firestore rules**; run the checklist above against your project.

## Known limitations
- All bundled tariffs are demonstration values, not official rates; only tariffs you mark verified (with a source) are labelled verified.
- Google sign-in, email delivery, App Check and rule enforcement depend on your Firebase project settings and are untested here.
- The Overview monthly chart is a labelled simulation; real trends are on Bill history.
- Profile photos are small embedded images, not files in cloud storage.
- Tariff changes take effect after a page reload.
