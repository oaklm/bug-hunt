const names = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function daysOf(word) {
  if (word === 'daily') return [0, 1, 2, 3, 4, 5, 6];
  if (word === 'weekdays') return [1, 2, 3, 4, 5];
  return names.includes(word) ? [names.indexOf(word)] : null;
}

// 'weekdays 05:30' becomes { days: [1, 2, 3, 4, 5], hour: 5, minute: 30 }.
export function parseRule(rule) {
  const [, word, hour, minute] = /^(\w+) ([01]\d|2[0-3]):([0-5]\d)$/.exec(rule) ?? [];
  const days = word && daysOf(word);
  if (!days) throw new Error(`This rule is not valid: ${rule}`);
  return { days, hour: Number(hour), minute: Number(minute) };
}
