// Roshan reads his digest in Texas time, so days and times are Central (America/Chicago).
export const CENTRAL_TIME_ZONE = "America/Chicago";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: CENTRAL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** The Central-time calendar day (YYYY-MM-DD) of a time. */
export const centralDayOf = (d: Date) => dayFormat.format(d);
