const texts = {
  seat: (event) => `Your seat for ${event} is confirmed.`,
  waiting: (event) => `${event} is full. You are on the waiting list.`,
  moved: (event) => `A seat for ${event} is free again, and it is yours.`,
  cancelled: (event) => `You have cancelled your place for ${event}.`,
};

export const mailFor = (kind, event, guest) => ({ to: guest, kind, text: texts[kind](event) });
