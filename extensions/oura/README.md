# Oura Ring

Get data from your [Oura ring experience](https://ouraring.com) to keep track of your readiness, sleep, activity, and more.

---

## Commands

- Get Sleep - Get your sleep score and contributing factors for the last night
- Get Readiness - Get your readiness score based on yesterday's factors
- Get Activity - Get your activity for today
- Get your latest workouts - Get your latest logged activities from Oura; either automatically logged or from outside sources
- Get Stress - Get the last two week's stress data: stress high, recovery high, and day summary.
- Get Resilience - Get the last two week's resilience and contributing factors.
- Info - Get your measurement data from Oura
- Menu Bar - See your Readiness, Sleep, and Activity scores at a glance in the menu bar

## Getting set up

Run any Oura command and choose **Sign in with Oura**. Approve access on Oura's website, and you'll be sent back to Raycast. That's it: no API keys or developer apps needed.

Some data requires an active Oura Membership.

### Using your own Oura developer app (optional)

If you'd rather use your own Oura API application:

1. Create an application at [developer.ouraring.com](https://developer.ouraring.com) with the Redirect URI `https://raycast.com/redirect?packageName=Extension`.
2. Enter its Client ID and Client Secret in the extension's **Custom Client ID** and **Custom Client Secret** preferences.
3. Run any command to sign in.

To switch back to the built-in sign-in, clear both fields.

## Privacy

Your Oura data goes straight from Oura to your Mac and is stored only there. See the [Privacy Policy](./PRIVACY.md) and [Terms of Use](./TERMS.md).
