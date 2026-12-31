import { parseRule } from './rules.js';
import { instantOf, localTime } from './zone.js';

// The first time after `after` at which a rule applies.
export function nextRun(rule, zone, after) {
  const { days, hour, minute } = parseRule(rule);
  const today = localTime(zone, after);
  for (let ahead = 0; ; ahead += 1) {
    // Only a calendar date, so UTC keeps every day at the same length.
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
    if (!days.includes(date.getUTCDay())) continue;
    const run = instantOf(zone, {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour,
      minute,
    });
    if (run > after) return run;
  }
}
