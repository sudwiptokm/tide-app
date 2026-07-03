# Tide — App Store & Play Store legal compliance

This file tells you exactly what to enter in the two store consoles so their
disclosures match how the app actually behaves. Keep it in sync with
`privacy-policy.md` if the app's data handling changes.

The **canonical, hosted** Privacy Policy and Terms live in the `tide-web` repo
(`Tide Privacy.dc.html` / `Tide Terms.dc.html`). The in-app screens
(`src/content/legal.ts`) mirror them, and the store listings must link to them.
Keep all three in sync.

Ground truth about Tide's data handling:
- Auth = **Clerk**, incl. **Sign in with Apple** and **Google** SSO (email, name, optional profile photo).
- Backend/storage = **Convex** (trip/financial content + receipt images).
- **No ads, no third-party analytics/tracking SDKs, no location, no contacts, no
  payment-card/bank data.** Tide does not process money.
- Photo-library access is requested only when the user attaches a receipt.
- Account deletion is implemented in-app (scrubs PII, anonymises shared ledger).

---

## 0. Before you submit (both stores)

- [ ] Host the Privacy Policy at a public HTTPS URL. Suggested: `https://tide.app/privacy`.
- [ ] Host the Terms at `https://tide.app/terms` (Play doesn't require it; good practice, and Apple links to it).
- [ ] Fill the `[CONTROLLER NAME]` / `[CONTROLLER ADDRESS]` placeholders in both docs.
- [ ] In-app links to both are wired in **Settings → Privacy Policy / Terms** (already added).
- [ ] Provide an account-deletion path — done in-app **and** documented (Google now
      also wants a way to *request* deletion without downloading: see §3).

---

## 1. Apple — App Privacy ("nutrition label")

App Store Connect → your app → **App Privacy**. Answer "Do you collect data?" =
**Yes**, then declare these types. For each, Tide's honest answers are:

- **Data used to track you:** NONE. (No cross-app/website tracking, no ad IDs.)
- **Data linked to the user:** yes — the items below are linked to identity.
- **Data used for third-party advertising / your advertising / analytics:** NO for all.

| Apple data type | Collected? | Linked to user | Purpose |
|---|---|---|---|
| Contact Info → **Email Address** | Yes | Yes | App Functionality (account/auth) |
| Contact Info → **Name** | Yes | Yes | App Functionality |
| User Content → **Photos** (receipts) | Yes | Yes | App Functionality |
| User Content → **Other User Content** (expenses, notes, trip data) | Yes | Yes | App Functionality |
| Financial Info → **Other Financial Info** (amounts/split records — *not* card/bank data) | Yes | Yes | App Functionality |
| Identifiers → **User ID** | Yes | Yes | App Functionality (auth account id) |
| Diagnostics → **Crash / Performance data** | Yes* | No | App Functionality |

\* Only if you enable any crash reporting. If you ship with none, answer **No** to
Diagnostics.

Everything else (Location, Contacts, Browsing/Search History, Health, Purchases,
Advertising Data, etc.) = **Not Collected**.

**Purpose to pick for all of the above:** "App Functionality". Do **not** tick
Analytics, Product Personalization, or Advertising.

### iOS permission strings (Info.plist)
Because the app uses the photo library, add a usage-description string. In
`app.json` under `expo.ios.infoPlist`:

```json
"ios": {
  "infoPlist": {
    "NSPhotoLibraryUsageDescription": "Tide uses your photo library so you can attach a receipt to an expense."
  }
}
```

(Also add `NSCameraUsageDescription` **only if** you later let users take a photo
in-app. Today the app only picks from the library, so the camera string is not
required.)

---

## 2. Google Play — Data Safety form

Play Console → **App content → Data safety**. Declarations that match the app:

- **Does your app collect or share user data?** → **Yes, collected.**
- **Is all data encrypted in transit?** → **Yes.**
- **Do you provide a way to request data deletion?** → **Yes** (in-app deletion +
  `sudwiptokmondal@gmail.com`). Provide the deletion URL/instructions (see §3).
- **Is data shared with third parties?** Sharing here means transfer to *other*
  companies for their own use. Clerk/Convex are **service providers/processors**
  acting for you — under Play's definition this is generally **"collected, not
  shared."** Declare **not shared** and note processors are used. (Do **not** mark
  advertising/analytics sharing — there is none.)

Data types to declare as **Collected** (purpose = *App functionality*; also
*Account management* for the identity items):

| Play category | Data type | Collected | Shared | Purpose |
|---|---|---|---|---|
| Personal info | Email address | Yes | No | App functionality, Account management |
| Personal info | Name | Yes | No | App functionality, Account management |
| Personal info | User IDs | Yes | No | App functionality, Account management |
| Photos and videos | Photos | Yes | No | App functionality |
| Financial info | Other financial info (expense amounts/records — *not* payment/bank data) | Yes | No | App functionality |
| App activity | Other user-generated content (trips, notes, activity) | Yes | No | App functionality |
| App info & performance | Crash logs / Diagnostics | Yes* | No | App functionality |

\* Only if crash reporting is enabled; otherwise omit.

Mark **not collected**: Location, Contacts, Payment info (card/bank), Health,
Messages, Calendar, Web browsing, Device/other IDs used for advertising.

---

## 3. Account & data deletion (Google requirement)

Google requires apps with accounts to offer deletion. Tide satisfies this:
- **In-app:** Settings → Delete account (implemented).
- **Off-app request path (required by Play):** publish a short web page or form,
  e.g. `https://tide.app/delete-account`, or state in the listing that users can
  email **sudwiptokmondal@gmail.com** to request deletion. Enter that URL in Play
  Console → Data safety → *Data deletion*. Page source: `docs/legal/delete-account.html`
  (deploy to `tide-web`).

What deletion does (state this on the page): personal data (email, name, avatar,
payment handle) is scrubbed and the account is unlinked from sign-in; financial
entries in shared trips are anonymised as "Former member" and retained for other
members' records.

---

## 4. Content rating / other listing bits

- **Apple age rating & Google content rating questionnaire:** Tide has no
  objectionable content; expect a low rating (4+ / Everyone). It contains no
  user-to-user open messaging beyond expense notes within a private group.
- **No login required to view a privacy policy** — the hosted URLs above are public.
- Keep the in-app Settings links and the hosted URLs pointing at the **same**
  current version.
