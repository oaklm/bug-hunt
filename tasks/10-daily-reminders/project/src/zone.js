// Local time and back, with the time zones that Node knows.

const formats = new Map();

function formatFor(zone) {
  if (!formats.has(zone)) {
    formats.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    }));
  }
  return formats.get(zone);
}

// What calendar and clock show in a zone.
export function localTime(zone, instant) {
  const parts = {};
  for (const { type, value } of formatFor(zone).formatToParts(instant)) {
    if (type !== 'literal') parts[type] = Number(value);
  }
  return parts;
}

// How far the clock in a zone is ahead of UTC, in milliseconds.
export function offsetAt(zone, instant) {
  const { year, month, day, hour, minute, second } = localTime(zone, instant);
  return Date.UTC(year, month - 1, day, hour, minute, second) - Math.floor(instant / 1000) * 1000;
}

// The moment at which the clock in a zone shows this time.
export function instantOf(zone, { year, month, day, hour, minute }) {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  return asUtc - offsetAt(zone, asUtc);
}
