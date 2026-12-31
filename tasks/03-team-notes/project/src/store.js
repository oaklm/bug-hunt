// Teams, members and notes, in memory. `now` can be replaced in tests.

export function createStore({ now = () => new Date().toISOString() } = {}) {
  const roles = new Map();
  const notes = new Map();
  let lastId = 0;

  return {
    addMember(team, user, role) {
      roles.set(`${team} ${user}`, role);
    },
    roleOf(team, user) {
      return roles.get(`${team} ${user}`);
    },
    addNote({ team, title, text, by }) {
      lastId += 1;
      const note = { id: `n${lastId}`, team, title, text, changedBy: by, changedAt: now() };
      notes.set(note.id, note);
      return { ...note };
    },
    noteById(id) {
      const note = notes.get(id);
      return note && { ...note };
    },
    notesOf(team) {
      return [...notes.values()].filter((note) => note.team === team).map((note) => ({ ...note }));
    },
    // Returns the note after the change, or nothing when there is no such note.
    changeNote(id, changes, by) {
      const note = notes.get(id);
      if (!note) return undefined;
      Object.assign(note, changes, { changedBy: by, changedAt: now() });
      return { ...note };
    },
    removeNote(id) {
      return notes.delete(id);
    },
  };
}
