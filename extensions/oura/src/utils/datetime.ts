export const getDate = (dayOffset: number = 0) => {
  const now: Date = new Date();
  now.setDate(now.getDate() + dayOffset); // Add or subtract days

  const year: number = now.getFullYear();
  const month: number = now.getMonth() + 1;
  const day: number = now.getDate();

  const formattedMonth: string = month.toString().padStart(2, "0");
  const formattedDay: string = day.toString().padStart(2, "0");

  const date: string = `${year}-${formattedMonth}-${formattedDay}`;
  return date;
};

export function getTimeDifference(startDateTime: string, endDateTime: string): number {
  const startDate = new Date(startDateTime);
  const endDate = new Date(endDateTime);

  const differenceInMilliseconds = endDate.getTime() - startDate.getTime();
  const differenceInMinutes = differenceInMilliseconds / (1000 * 60);

  return differenceInMinutes;
}

/** Start date for "the last N days", counting today: 1 → today, 14 → 13 days ago. */
export function calculatePastDate(numberOfDays: number): string {
  // The old version added 1 to the day of the month without rolling over, so near a month's end it
  // produced invalid dates such as "2026-10-32".
  return getDate(-(Math.max(1, numberOfDays) - 1));
}
