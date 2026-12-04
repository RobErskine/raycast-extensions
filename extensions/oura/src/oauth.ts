import { environment, getPreferenceValues, LaunchType, LocalStorage, OAuth } from "@raycast/api";
import { randomUUID } from "node:crypto";

const OURA_AUTHORIZE_URL = "https://cloud.ouraring.com/oauth/authorize";
const OURA_TOKEN_URL = "https://api.ouraring.com/oauth/token";

// Built-in "Oura for Raycast" app, via Raycast's PKCE proxy (https://oauth.raycast.com).
// Oura requires the client secret for every token request; the proxy URLs carry it encrypted
// and the proxy adds it server-side, so the secret never ships in the extension.
const SHARED_CLIENT_ID = "22106d07-0aa1-4ea2-a0d3-73bec7dd7a43";
const PROXY_AUTHORIZE_URL =
  "https://oauth.raycast.com/v1/authorize/2.4pSeRJcTgJ8DD4VauaEzx8Usui-av8BZD_xd2q1tMGp28elzh32RgUux40HVnsrXMDVXPX4rdiDrtHUyH28E8kw0-VDz3zZyIZqGnyC7UV0epqCrPhgVvSIy9DktCsCeQBHa64cyxwjPAPhtiC22jiF93csybyDSlNqrrSlIsQ";
const PROXY_TOKEN_URL =
  "https://oauth.raycast.com/v1/token/2.N26qRVFszKArNny23DqISTKuEjwvNN-5e2wcvOYruCGAB1er4kYGzBSJ2N4xdtbIm-BSZDmdwwS5DdlXNFZob1DDe3Kn12IgeTPws9UCzjHJN4uDSr67gWxqflRTQOTldui8AVKEFAUyYI7Hz03_8TodEEpWU5sqMg";
const PROXY_REFRESH_TOKEN_URL =
  "https://oauth.raycast.com/v1/refresh-token/2.CWGDI_cp9Y78sIRS0KowOp020bTGIkpx_Nd8Dv6k_YYiPzSIHjkmkUVADVT75HS64Qr-CRqVRT2S_OFfMTPNluoa1BLZzGxeVJlq3eK_HXghxroIRvk3znG7SGpQqBEQVaHvp8m8Pg8L_BakpAF02SjutPQji23VzA";

// Only the scopes the commands read: personal info (incl. email), daily summaries, workouts.
const SCOPES = "email personal daily workout";

export const USER_AGENT = "Raycast-Oura/3.0";

// Which client ID the stored tokens were issued to. Refresh tokens only work with that client.
const TOKEN_OWNER_KEY = "oura_token_client_id";

// Cross-command lock around token refresh only: refresh tokens are single-use, so two commands
// refreshing at once (e.g. menu bar + background summary) would log the user out. It is never
// held during interactive sign-in, so a slow or abandoned browser step can't block other commands.
const LOCK_KEY = "oura_refresh_lock";
const LOCK_STALE_MS = 20_000;
const LOCK_POLL_MS = 250;

const client = new OAuth.PKCEClient({
  redirectMethod: OAuth.RedirectMethod.Web,
  providerName: "Oura",
  providerIcon: "command-icon.png",
  description: "Connect your Oura account to see your sleep, readiness and activity in Raycast.",
});

/** No usable tokens, and this command can't show the sign-in overlay (menu bar, background). */
export class NotSignedInError extends Error {
  constructor() {
    super("Not connected to Oura. Open any Oura command to sign in.");
    this.name = "NotSignedInError";
  }
}

/** The token endpoint rejected a code exchange or refresh. */
export class TokenRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly usingCustomCredentials: boolean,
  ) {
    super(message);
    this.name = "TokenRequestError";
  }
}

interface Credentials {
  clientId: string;
  /** Set only for a user's own Oura app; those requests go straight to Oura. */
  clientSecret?: string;
  authorizeUrl: string;
  tokenUrl: string;
  refreshTokenUrl: string;
}

function getCredentials(): Credentials {
  const { client_id, client_secret } = getPreferenceValues<Preferences>();
  const clientId = client_id?.trim();
  const clientSecret = client_secret?.trim();

  if (clientId && clientSecret) {
    return {
      clientId,
      clientSecret,
      authorizeUrl: OURA_AUTHORIZE_URL,
      tokenUrl: OURA_TOKEN_URL,
      refreshTokenUrl: OURA_TOKEN_URL,
    };
  }
  if (clientId || clientSecret) {
    throw new TokenRequestError(
      "Only one of Client ID and Client Secret is set. Fill in both to use your own Oura app, or clear both to use the built-in sign-in.",
      0,
      true,
    );
  }
  return {
    clientId: SHARED_CLIENT_ID,
    authorizeUrl: PROXY_AUTHORIZE_URL,
    tokenUrl: PROXY_TOKEN_URL,
    refreshTokenUrl: PROXY_REFRESH_TOKEN_URL,
  };
}

let inFlight: Promise<string> | undefined;

/** Returns a valid access token, refreshing or signing in as needed. */
export function getAccessToken(): Promise<string> {
  inFlight ??= resolveAccessToken().finally(() => {
    inFlight = undefined;
  });
  return inFlight;
}

/** Drops stored tokens so the next request starts a fresh sign-in. */
export async function signOut(): Promise<void> {
  await client.removeTokens();
  await LocalStorage.removeItem(TOKEN_OWNER_KEY);
}

async function resolveAccessToken(): Promise<string> {
  const creds = getCredentials();

  const tokens = await usableTokens(creds);
  if (tokens && !tokens.isExpired()) return tokens.accessToken;

  if (tokens?.refreshToken) {
    const refreshed = await withLock(() => refresh(creds));
    if (refreshed) return refreshed;
  }

  // Only view commands launched by the user can show Raycast's sign-in overlay. Menu bar and
  // no-view commands would wait forever, so they ask the user to open a view command instead.
  if (environment.commandMode !== "view" || environment.launchType === LaunchType.Background) {
    throw new NotSignedInError();
  }
  return signIn(creds);
}

/** Refreshes the stored tokens. Returns undefined if they can't be refreshed and sign-in is needed. */
async function refresh(creds: Credentials): Promise<string | undefined> {
  // Re-read: another command may have refreshed while we waited for the lock.
  const tokens = await usableTokens(creds);
  if (!tokens) return undefined;
  if (!tokens.isExpired()) return tokens.accessToken;
  if (!tokens.refreshToken) return undefined;

  try {
    const refreshed = await requestTokens(creds, { grant_type: "refresh_token", refresh_token: tokens.refreshToken });
    refreshed.refresh_token ??= tokens.refreshToken;
    return await storeTokens(creds, refreshed);
  } catch (error) {
    // Only a 400 means Oura rejected this refresh token (revoked, already used, or issued to another
    // app). Rate limits, proxy errors, bad custom credentials and outages are temporary or need the
    // user to act, so keep the session and let the error show; signing out would force a new sign-in.
    if (!(error instanceof TokenRequestError) || error.status !== 400) throw error;

    // Refresh tokens are single-use: if another command refreshed with this one first, it stored a
    // newer token set. Use that instead of deleting the session it just saved.
    const current = await client.getTokens();
    if (current?.accessToken && current.refreshToken && current.refreshToken !== tokens.refreshToken) {
      return current.accessToken;
    }
    await signOut();
    return undefined;
  }
}

async function signIn(creds: Credentials): Promise<string> {
  const authRequest = await client.authorizationRequest({
    endpoint: creds.authorizeUrl,
    clientId: creds.clientId,
    scope: SCOPES,
  });
  const { authorizationCode } = await client.authorize(authRequest);
  return storeTokens(
    creds,
    await requestTokens(creds, {
      grant_type: "authorization_code",
      code: authorizationCode,
      redirect_uri: authRequest.redirectURI,
      code_verifier: authRequest.codeVerifier,
    }),
  );
}

/** Stored tokens, or undefined if there are none or they belong to a different Oura app. */
async function usableTokens(creds: Credentials): Promise<OAuth.TokenSet | undefined> {
  const tokens = await client.getTokens();
  if (!tokens?.accessToken) return undefined;

  // Tokens saved by v2.x have no owner recorded; those always came from the user's own app.
  const owner = (await LocalStorage.getItem<string>(TOKEN_OWNER_KEY)) ?? (creds.clientSecret ? creds.clientId : null);
  if (owner !== creds.clientId) {
    await signOut();
    return undefined;
  }
  return tokens;
}

async function storeTokens(creds: Credentials, response: OAuth.TokenResponse): Promise<string> {
  // Record the owner first: a command reading in between must never see new tokens without an
  // owner, or usableTokens would treat them as another app's and delete them.
  await LocalStorage.setItem(TOKEN_OWNER_KEY, creds.clientId);
  await client.setTokens(response);
  return response.access_token;
}

async function requestTokens(creds: Credentials, params: Record<string, string>): Promise<OAuth.TokenResponse> {
  const url = params.grant_type === "refresh_token" ? creds.refreshTokenUrl : creds.tokenUrl;
  const fields = { ...params, client_id: creds.clientId };

  // Oura takes form-encoded bodies; Raycast's proxy takes JSON (as @raycast/utils sends it)
  // and re-encodes for Oura with the secret added.
  const response = creds.clientSecret
    ? await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": USER_AGENT },
        body: new URLSearchParams({ ...fields, client_secret: creds.clientSecret }),
      })
    : await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "User-Agent": USER_AGENT },
        body: JSON.stringify(fields),
      });

  if (!response.ok) {
    const detail = await response.text();
    console.error(`Oura token request (${params.grant_type}) failed: ${response.status} ${detail}`);
    throw new TokenRequestError(
      describeTokenError(response.status, detail, creds),
      response.status,
      !!creds.clientSecret,
    );
  }

  return (await response.json()) as OAuth.TokenResponse;
}

function describeTokenError(status: number, detail: string, creds: Credentials): string {
  const custom = !!creds.clientSecret;
  if (status === 401 || detail.includes("invalid_client")) {
    return custom
      ? "Oura rejected the Client ID or Client Secret in preferences. Check them against your app at developer.ouraring.com (the secret may have been reset), or clear both to use the built-in sign-in."
      : "Oura rejected the extension's built-in app credentials. Please report this to the extension author.";
  }
  if (detail.includes("invalid_grant")) {
    return "Your Oura session expired or was revoked. Sign in again.";
  }
  if (status >= 500) {
    return custom
      ? "Oura's sign-in service is unavailable. Try again shortly."
      : "Raycast's sign-in proxy or Oura is unavailable. Try again shortly.";
  }
  return `Oura sign-in failed (HTTP ${status}).`;
}

interface Lock {
  owner: string;
  at: number;
}

async function readLock(): Promise<Lock | undefined> {
  const raw = await LocalStorage.getItem<string>(LOCK_KEY);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as Lock;
  } catch {
    return { owner: "", at: Number(raw) || 0 }; // a lock written by an earlier version
  }
}

/**
 * Runs fn while holding a lock shared by every command and widget of the extension.
 * LocalStorage has no atomic compare-and-set, so after writing the lock we read it back and only
 * proceed if it's still ours; a command that lost the race waits for the winner instead.
 */
async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const owner = randomUUID();
  for (;;) {
    const held = await readLock();
    // A lock older than LOCK_STALE_MS belongs to a command that was killed mid-refresh.
    if (held && Date.now() - held.at <= LOCK_STALE_MS) {
      await new Promise((resolve) => setTimeout(resolve, LOCK_POLL_MS));
      continue;
    }
    await LocalStorage.setItem(LOCK_KEY, JSON.stringify({ owner, at: Date.now() } satisfies Lock));
    await new Promise((resolve) => setTimeout(resolve, 50)); // let a concurrent writer land
    if ((await readLock())?.owner === owner) break;
  }

  try {
    return await fn();
  } finally {
    if ((await readLock())?.owner === owner) await LocalStorage.removeItem(LOCK_KEY);
  }
}
