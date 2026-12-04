import {
  Action,
  ActionPanel,
  Detail,
  environment,
  Icon,
  launchCommand,
  LaunchType,
  openExtensionPreferences,
} from "@raycast/api";
import { NotSignedInError, signOut, TokenRequestError } from "./oauth";
import { OuraApiError } from "./utils/ouraData";

interface Problem {
  title: string;
  body: string;
  offerPreferences?: boolean;
  offerReconnect?: boolean;
}

export function describeError(error: Error): Problem {
  if (error instanceof NotSignedInError) {
    return { title: "Connect Your Oura Account", body: "Sign in with Oura to see your data in Raycast." };
  }
  if (error instanceof TokenRequestError) {
    return { title: "Oura Sign-In Failed", body: error.message, offerPreferences: error.usingCustomCredentials };
  }
  if (error instanceof OuraApiError) {
    switch (error.status) {
      case 401:
        return { title: "Oura Session Expired", body: "Your Oura session ended. Try again to sign back in." };
      case 403:
        return {
          title: "Oura Denied Access",
          body: "Oura didn't allow access to this data. This usually means your Oura Membership is inactive, or you turned off this data type when you connected. Reconnect to review the permissions.",
          offerReconnect: true,
        };
      case 429:
        return { title: "Too Many Requests", body: "Oura's rate limit was reached. Wait a few minutes and try again." };
      default:
        return { title: "Couldn't Load Oura Data", body: `Oura returned HTTP ${error.status}.\n\n${error.message}` };
    }
  }
  return { title: "Couldn't Load Oura Data", body: error.message };
}

/** Reopens the current command, with the arguments it was launched with (e.g. Workouts' days). */
async function relaunch(launchArguments?: Record<string, string>) {
  await launchCommand({ name: environment.commandName, type: LaunchType.UserInitiated, arguments: launchArguments });
}

export default function ErrorView({
  error,
  launchArguments,
}: {
  error: Error;
  launchArguments?: Record<string, string>;
}) {
  const problem = describeError(error);

  return (
    <Detail
      markdown={`# ${problem.title}\n\n${problem.body}`}
      actions={
        <ActionPanel>
          <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={() => relaunch(launchArguments)} />
          {problem.offerReconnect && (
            <Action
              title="Reconnect Oura Account"
              icon={Icon.Link}
              onAction={async () => {
                await signOut();
                await relaunch(launchArguments);
              }}
            />
          )}
          {problem.offerPreferences && (
            <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
          )}
        </ActionPanel>
      }
    />
  );
}
