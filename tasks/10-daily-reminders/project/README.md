# Daily reminders

Sends short reminders at a fixed local time.

- A rule is `daily 05:30`, `weekdays 05:30` (Monday to Friday) or a single day such as `sunday 05:30`. Each reminder has its own time zone.
- `nextRun(rule, zone, after)` in `src/next.js` gives the first time after `after`. All times inside the program are milliseconds since 1970, as from `Date.now()`.
- `createPlanner({ send, now })` in `src/planner.js` holds the reminders. A timer calls `tick()` again and again, which sends everything that is due. After a longer stop, a reminder that was missed comes once and not once for each day.
- When clocks go forward, a time that does not exist on that day comes as much later as the clock jumped: 02:30 becomes 03:30.
- When clocks go back, a time that comes twice on that day counts the first time only.

Run the tests with `npm test`.
