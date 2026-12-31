import { nextRun } from './next.js';
import { showTime } from './text.js';

export function createPlanner({ send, now = Date.now }) {
  const reminders = new Map();

  return {
    add({ id, rule, zone, text }) {
      reminders.set(id, { id, rule, zone, text, next: nextRun(rule, zone, now()) });
    },
    remove(id) {
      return reminders.delete(id);
    },
    list() {
      return [...reminders.values()]
        .sort((one, other) => one.next - other.next)
        .map(({ id, text, zone, next }) => ({ id, text, next: showTime(zone, next) }));
    },
    // Sends what is due and plans the next time for it.
    tick() {
      const time = now();
      for (const reminder of reminders.values()) {
        if (reminder.next > time) continue;
        reminder.next = nextRun(reminder.rule, reminder.zone, time);
        send({ id: reminder.id, text: reminder.text });
      }
    },
  };
}
