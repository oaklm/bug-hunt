import { requireRole } from './access.js';
import { badRequest, notFound } from './errors.js';

const maxTitle = 120;

function checkText({ title, text }) {
  if (title !== undefined && (typeof title !== 'string' || !title.trim() || title.length > maxTitle)) {
    throw badRequest(`The title needs 1 to ${maxTitle} characters.`);
  }
  if (text !== undefined && typeof text !== 'string') throw badRequest('The text is missing.');
}

function noteOfTeam(store, { team, note: id }) {
  const note = store.noteById(id);
  if (!note || note.team !== team) throw notFound();
  return note;
}

export function listNotes({ store, user, params }) {
  requireRole(store, params.team, user, 'viewer');
  const notes = store.notesOf(params.team).map(({ id, title, changedAt }) => ({ id, title, changedAt }));
  return { status: 200, body: { notes } };
}

export function readNote({ store, user, params }) {
  requireRole(store, params.team, user, 'viewer');
  return { status: 200, body: noteOfTeam(store, params) };
}

export function addNote({ store, user, params, body }) {
  requireRole(store, params.team, user, 'editor');
  const { title, text = '' } = body;
  if (title === undefined) throw badRequest('The title is missing.');
  checkText({ title, text });
  return { status: 201, body: store.addNote({ team: params.team, title, text, by: user }) };
}

export function changeNote({ store, user, params, body }) {
  requireRole(store, params.team, user, 'editor');
  checkText(body);
  const changes = {};
  if (body.title !== undefined) changes.title = body.title;
  if (body.text !== undefined) changes.text = body.text;
  const note = store.changeNote(params.note, changes, user);
  if (!note) throw notFound();
  return { status: 200, body: note };
}

export function removeNote({ store, user, params }) {
  requireRole(store, params.team, user, 'owner');
  const note = noteOfTeam(store, params);
  store.removeNote(note.id);
  return { status: 204 };
}
