const HOUR = 60 * 60 * 1000;

// Yesterday's date in Hong Kong, as YYYY-MM-DD. Whatever on the site carries the date or the year of "now" carries this one, as a newspaper that
// was set last night does, so no such date is ever written down anywhere. Hong Kong is eight hours ahead of UTC all the year round.
export function getYesterday(now: Date = new Date()): string {
  return new Date(now.getTime() + (8 - 24) * HOUR).toISOString().slice(0, 10);
}
