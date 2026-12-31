// The rules for one event. Nothing here waits or saves.

export const newEvent = (seats) => ({ seats, guests: [], waiting: [] });

export function placeOf(event, guest) {
  if (event.guests.includes(guest)) return 'seat';
  if (event.waiting.includes(guest)) return 'waiting';
  return null;
}

export function addGuest(event, guest) {
  const place = event.guests.length < event.seats ? 'seat' : 'waiting';
  (place === 'seat' ? event.guests : event.waiting).push(guest);
  return place;
}

// Returns the guest who moves up from the waiting list, if there is one.
export function removeGuest(event, guest) {
  const hadSeat = event.guests.includes(guest);
  event.guests = event.guests.filter((one) => one !== guest);
  event.waiting = event.waiting.filter((one) => one !== guest);
  if (!hadSeat || event.waiting.length === 0) return null;
  const next = event.waiting.shift();
  event.guests.push(next);
  return next;
}
