# Deep linking

Invite links open the app on the Join screen with the code prefilled. Routing is
handled by `src/app/+native-intent.ts` → `mapInvitePath` (`src/lib/deeplink.ts`),
which rewrites `.../j/CODE` to `/trip/join?code=CODE`.

## Works today (no domain needed)

Custom-scheme links work whenever the app is installed:

    npx uri-scheme open "tideapp://j/ABC123" --ios
    npx uri-scheme open "tideapp://j/ABC123" --android

Expected: the app opens on the Join screen with `ABC123` prefilled.

## Universal Links / App Links (needs the tide.app domain)

`app.json` already declares `applinks:tide.app` (iOS) and an `autoVerify`
intent filter for `https://tide.app/j/*` (Android). These stay inert until the
domain serves the two association files below over HTTPS.

### iOS — host at `https://tide.app/.well-known/apple-app-site-association`

Serve as `application/json`, no file extension:

    {
      "applinks": {
        "apps": [],
        "details": [
          {
            "appID": "<APPLE_TEAM_ID>.com.tide.app",
            "paths": ["/j/*"]
          }
        ]
      }
    }

`<APPLE_TEAM_ID>` comes from the Apple Developer account (Membership → Team ID).

### Android — host at `https://tide.app/.well-known/assetlinks.json`

    [
      {
        "relation": ["delegate_permission/common.handle_all_urls"],
        "target": {
          "namespace": "android_app",
          "package_name": "com.tide.app",
          "sha256_cert_fingerprints": ["<ANDROID_RELEASE_SHA256>"]
        }
      }
    ]

`<ANDROID_RELEASE_SHA256>` is the release signing key fingerprint (from the
keystore via `keytool -list -v`, or Play Console → App integrity).

After hosting both files, rebuild (EAS) and re-test with real
`https://tide.app/j/CODE` links.

## Cold install (no domain yet)

Today's flow when the recipient does not have the app: the sharer taps **Copy**
on the invite screen (copies the raw code), sends it in a message; the recipient
installs the app, opens **Join a trip**, and taps **Paste code** to fill it in.

The fully automatic carry — tapping `https://tide.app/j/CODE`, being sent to the
App Store, and the app auto-filling the code on first launch — needs a web
landing page on `tide.app` that stashes the code before the store redirect. That
is blocked on owning the domain and is not built.
