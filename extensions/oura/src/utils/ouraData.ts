import { useCachedPromise } from "@raycast/utils";
import { getAccessToken, signOut, USER_AGENT } from "../oauth";

const API_BASE_URL = "https://api.ouraring.com/v2/";

/** A non-2xx response from the Oura data API. */
export class OuraApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "OuraApiError";
  }
}

/** GET an Oura API route (relative to /v2/) with a valid access token. */
export async function ouraFetch<T>(route: string): Promise<T> {
  const accessToken = await getAccessToken();
  const response = await fetch(`${API_BASE_URL}${route}`, {
    headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": USER_AGENT },
  });

  if (!response.ok) {
    const body = await response.text();
    console.error(`Oura API ${route} failed: ${response.status} ${body}`);
    // The token was revoked or expired early; drop it so the next attempt signs in again.
    if (response.status === 401) await signOut();
    throw new OuraApiError(body || response.statusText, response.status);
  }

  return (await response.json()) as T;
}

export function oura<T>(route: string) {
  const { isLoading, data, revalidate, error } = useCachedPromise(
    (routeParam: string) => ouraFetch<T>(routeParam),
    [route],
  );

  return { isLoading, data, revalidate, error };
}
