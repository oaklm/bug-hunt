import { addGuest, newEvent, placeOf, removeGuest } from './event.js';
import { createLocks } from './locks.js';
import { mailFor } from './mails.js';

const keyOf = (event) => `event:${event}`;

export function createSeats({ store, sendMail }) {
  const locks = createLocks();

  async function load(event) {
    const saved = await store.read(keyOf(event));
    if (!saved) throw new Error(`There is no event ${event}.`);
    return saved;
  }

  return {
    async addEvent(event, seats) {
      await store.write(keyOf(event), newEvent(seats));
    },

    async book(event, guest) {
      const { place, isNew } = await locks.run(keyOf(event), async () => {
        const saved = await load(event);
        const known = placeOf(saved, guest);
        if (known) return { place: known, isNew: false };
        const given = addGuest(saved, guest);
        await store.write(keyOf(event), saved);
        return { place: given, isNew: true };
      });
      if (isNew) await sendMail(mailFor(place, event, guest));
      return place;
    },

    async cancel(event, guest) {
      const { found, next } = await locks.run(keyOf(event), async () => {
        const saved = await load(event);
        if (!placeOf(saved, guest)) return { found: false };
        const moved = removeGuest(saved, guest);
        await store.write(keyOf(event), saved);
        return { found: true, next: moved };
      });
      if (!found) return false;
      await sendMail(mailFor('cancelled', event, guest));
      if (next) await sendMail(mailFor('moved', event, next));
      return true;
    },

    show: load,
  };
}
