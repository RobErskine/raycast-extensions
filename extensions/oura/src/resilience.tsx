import { List, updateCommandMetadata, Icon, Color } from "@raycast/api";
import { oura } from "./utils/ouraData";
import { getDate } from "./utils/datetime";
import { ResilienceResponse } from "./types";
import ErrorView from "./error-view";

export default function Command() {
  const resilience = oura(
    `usercollection/daily_resilience?start_date=${getDate(-14)}&end_date=${getDate(1)}`,
  ) as ResilienceResponse;

  if (resilience.isLoading) {
    return <List isLoading={resilience.isLoading} />;
  }

  if (resilience.error) {
    return <ErrorView error={resilience.error} />;
  }

  if (!resilience.data.data.length) {
    return (
      <List>
        <List.Item title={`Resilience`} subtitle={`No resilience data available. Open the Oura app to sync data.`} />
      </List>
    );
  }

  // Look today up by date: Oura lists days oldest first, and today's entry is missing until the ring syncs.
  const rToday = resilience.data.data.find((entry) => entry.day === getDate());
  updateCommandMetadata({
    subtitle: rToday
      ? `Resilience: ${rToday.level} | Sleep: ${rToday.contributors.sleep_recovery} | Daytime: ${rToday.contributors.daytime_recovery} | Stress: ${rToday.contributors.stress}`
      : "Resilience: no data yet today",
  });

  const resilienceDays = [...resilience.data.data].reverse();

  return (
    <List isLoading={resilience.isLoading}>
      {resilienceDays.map((resilience) => (
        <List.Item
          key={resilience.day}
          title={`Resilience: ${resilience.day}`}
          subtitle={resilience.level}
          accessories={[
            { text: { value: `Sleep: ${resilience.contributors.sleep_recovery}`, color: Color.Blue }, icon: Icon.Moon },
            {
              text: { value: `Daytime: ${resilience.contributors.daytime_recovery}`, color: Color.Green },
              icon: Icon.Sun,
            },
            { text: { value: `Stress: ${resilience.contributors.stress}`, color: Color.Yellow }, icon: Icon.Heartbeat },
          ]}
        />
      ))}
    </List>
  );
}
