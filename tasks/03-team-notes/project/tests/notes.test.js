import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';

let handle;
let id;

beforeEach(() => {
  const store = createStore();
  store.addMember('harbour', 'u-1', 'owner');
  store.addMember('harbour', 'u-2', 'editor');
  store.addMember('harbour', 'u-3', 'viewer');
  handle = createApp(store);
  id = handle({ method: 'POST', path: '/teams/harbour/notes', user: 'u-1', body: { title: 'Plan', text: 'One' } }).body.id;
});

test('members see the notes of their team', () => {
  const { status, body } = handle({ method: 'GET', path: '/teams/harbour/notes', user: 'u-3' });
  assert.equal(status, 200);
  assert.deepEqual(body.notes.map((note) => note.title), ['Plan']);
});

test('an editor changes a note', () => {
  const { status, body } = handle({ method: 'PATCH', path: `/teams/harbour/notes/${id}`, user: 'u-2', body: { text: 'Two' } });
  assert.equal(status, 200);
  assert.deepEqual([body.title, body.text, body.changedBy], ['Plan', 'Two', 'u-2']);
});

test('a viewer changes nothing', () => {
  assert.equal(handle({ method: 'PATCH', path: `/teams/harbour/notes/${id}`, user: 'u-3', body: { text: 'Two' } }).status, 403);
  assert.equal(handle({ method: 'DELETE', path: `/teams/harbour/notes/${id}`, user: 'u-3' }).status, 403);
});

test('strangers find nothing', () => {
  assert.equal(handle({ method: 'GET', path: '/teams/harbour/notes', user: 'u-9' }).status, 404);
  assert.equal(handle({ method: 'GET', path: `/teams/harbour/notes/${id}`, user: 'u-9' }).status, 404);
});

test('an owner removes a note', () => {
  assert.equal(handle({ method: 'DELETE', path: `/teams/harbour/notes/${id}`, user: 'u-1' }).status, 204);
  assert.equal(handle({ method: 'GET', path: `/teams/harbour/notes/${id}`, user: 'u-1' }).status, 404);
});

test('a title is needed', () => {
  assert.equal(handle({ method: 'POST', path: '/teams/harbour/notes', user: 'u-1', body: { text: 'x' } }).status, 400);
  assert.equal(handle({ method: 'PATCH', path: `/teams/harbour/notes/${id}`, user: 'u-1', body: { title: ' ' } }).status, 400);
});
