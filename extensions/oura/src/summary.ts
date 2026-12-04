import { updateCommandMetadata } from "@raycast/api";
import { getDate } from "./utils/datetime";
import { ReadinessResponse, SleepResponse, ActivityResponse } from "./types";
import { convertMeters, numberWithCommas } from "./utils/measurement";
import { ouraFetch } from "./utils/ouraData";
import { NotSignedInError } from "./oauth";

interface AllStatus {
  readiness: ReadinessResponse;
  sleep: SleepResponse;
  activity: ActivityResponse;
}

const fetchData = async (): Promise<AllStatus | NotSignedInError | undefined> => {
  try {
    const [readinessJson, sleepJson, activityJson] = await Promise.all([
      ouraFetch<ReadinessResponse["data"]>(
        `usercollection/daily_readiness?start_date=${getDate()}&end_date=${getDate()}`,
      ),
      ouraFetch<SleepResponse["data"]>(`usercollection/daily_sleep?start_date=${getDate()}&end_date=${getDate()}`),
      ouraFetch<ActivityResponse["data"]>(
        `usercollection/daily_activity?start_date=${getDate()}&end_date=${getDate(1)}`,
      ),
    ]);

    return {
      readiness: { data: readinessJson } as ReadinessResponse,
      sleep: { data: sleepJson } as SleepResponse,
      activity: { data: activityJson } as ActivityResponse,
    };
  } catch (error) {
    console.error("Error fetching data:", error);
    return error instanceof NotSignedInError ? error : undefined;
  }
};

export default async function Command() {
  const data = await fetchData();

  if (!data || data instanceof NotSignedInError) {
    await updateCommandMetadata({
      subtitle: data ? "Open an Oura command to sign in" : "Readiness, Sleep, and Activity from Oura",
    });
    return;
  }

  const readinessScore = data.readiness?.data?.data[0]?.score as number,
    sleepScore = data.sleep?.data?.data[0]?.score as number,
    activityScore = data.activity?.data?.data[0]?.score as number,
    steps = data.activity?.data?.data[0]?.steps as number,
    distance = data.activity?.data?.data[0]?.equivalent_walking_distance as number;

  await updateCommandMetadata({
    subtitle: `Readiness: ${readinessScore ?? "N/A"} | Sleep: ${sleepScore ?? "N/A"} | Activity: ${activityScore ?? "N/A"} · Steps: ${numberWithCommas(steps ?? 0)} · Distance: ${convertMeters(distance ?? 0)}`,
  });
}
