# Privacy Policy — Oura for Raycast

_Effective December 3, 2026_

This policy covers the Oura extension for [Raycast](https://raycast.com) ("the extension"), developed and maintained by Rob Erskine ("I", "me"). It explains what data the extension accesses from your Oura account, where that data goes, and how to remove it.

The short version: your Oura data goes from Oura's servers straight to your Mac and stays there. I don't run a server that receives, stores or analyzes your health data, and I never sell or share it.

## What the extension accesses

When you connect your Oura account, you choose which data to share on Oura's consent screen. The extension asks for:

| Oura permission | What it's used for |
| --- | --- |
| `personal` | Age, weight, height and biological sex, shown in the "Get Oura Personal Info" command |
| `email` | Your Oura account email, shown in the same command |
| `daily` | Daily sleep, readiness, activity, stress and resilience summaries, shown in their commands, the Summary command and the menu bar |
| `workout` | Workout summaries, shown in the "Latest Oura Workouts" command |

The extension only reads data. It never writes to or changes your Oura account.

## How your data flows

1. **Signing in.** You approve access on Oura's own website. Oura sends a one-time authorization code back to Raycast.
2. **Getting a token.** Oura requires the extension's app secret to turn that code into an access token, and the secret can't be safely shipped inside a desktop extension. So that exchange, and later token refreshes, go through [Raycast's OAuth proxy](https://oauth.raycast.com), a service Raycast runs for extensions. The proxy adds the app secret, forwards the request to Oura and passes Oura's response (your tokens) back to your Mac. Raycast states that the proxy doesn't store app secrets or client IDs. I don't operate the proxy and can't see any data that passes through it. **Only sign-in and token-refresh requests use the proxy. Your Oura health data never passes through it.**
3. **Reading your data.** The extension calls Oura's API directly from your Mac with your access token. Responses come straight to your Mac.

If you enter your own Oura developer app's Client ID and Client Secret in the extension preferences, the proxy isn't used at all. Every request goes directly between your Mac and Oura.

## What's stored, and where

Everything is stored **locally on your Mac**, by Raycast:

- **Access and refresh tokens:** in Raycast's encrypted storage.
- **Recently fetched Oura data:** in Raycast's local cache, so commands open quickly and the menu bar can show your latest scores.
- **Preferences:** units, menu bar display, and any custom Client ID or Secret you enter, in Raycast's preference storage.

I have no access to any of this. The extension includes no analytics, tracking or advertising.

Raycast's handling of data inside the Raycast app is covered by [Raycast's privacy policy](https://www.raycast.com/privacy). Oura's handling of your data is covered by [Oura's privacy policy](https://ouraring.com/privacy-policy).

## Sharing

I don't sell, rent or share your data with anyone. Because I don't receive your Oura data, I have nothing to share. The only third parties involved are Oura, which provides the data, and Raycast, which runs the extension on your Mac and operates the sign-in proxy described above.

## Your choices: revoking access and deleting data

- **Disconnect the extension:** in Raycast, go to Settings → Extensions → Oura and choose **Logout**. This deletes the stored tokens from your Mac.
- **Revoke access at Oura:** remove the app from your connected apps in your Oura account. Oura will stop issuing data to the extension right away.
- **Delete cached data:** uninstalling the extension in Raycast removes its tokens, cache and preferences from your Mac.
- **Change what you share:** log out, then reconnect and pick different permissions on Oura's consent screen.

Since I hold no copies of your Oura data, these steps remove everything the extension has. If you have a question or a deletion request, email me (below) and I'll respond within 72 hours.

## Children

The extension isn't directed at children under 16 and I don't knowingly collect data from them.

## Changes

If this policy changes, I'll update this page and its effective date, and note the change in the extension's [changelog](./CHANGELOG.md).

## Contact

Rob Erskine — [rob@roberskine.com](mailto:rob@roberskine.com)

The extension's source code is public, so you can check how it handles your data: [github.com/raycast/extensions/tree/main/extensions/oura](https://github.com/raycast/extensions/tree/main/extensions/oura)
