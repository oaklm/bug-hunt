import { HttpError, notFound } from './errors.js';
import { addNote, changeNote, listNotes, readNote, removeNote } from './notes.js';

const routes = [
  ['GET', '/teams/:team/notes', listNotes],
  ['POST', '/teams/:team/notes', addNote],
  ['GET', '/teams/:team/notes/:note', readNote],
  ['PATCH', '/teams/:team/notes/:note', changeNote],
  ['DELETE', '/teams/:team/notes/:note', removeNote],
].map(([method, path, run]) => ({ method, parts: path.split('/'), run }));

function match(parts, path) {
  const given = path.split('/');
  if (given.length !== parts.length) return null;
  const params = {};
  for (const [index, part] of parts.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(given[index]);
    else if (part !== given[index]) return null;
  }
  return params;
}

export function createApp(store) {
  return function handle({ method, path, user, body = {} }) {
    try {
      for (const route of routes) {
        const params = route.method === method && match(route.parts, path);
        if (params) return route.run({ store, user, params, body });
      }
      throw notFound();
    } catch (error) {
      if (error instanceof HttpError) return { status: error.status, body: { error: error.message } };
      throw error;
    }
  };
}
