/** The fields activityDurationInWeeks reads: the dates and the optional entered duration. */
export interface ActivityDates {
  startDate: string;
  stopDate: string;
  durationInWeeks?: number | null;
}
