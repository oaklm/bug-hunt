import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { createStore } from '../src/store.js';

let handle;
let harbour;
let meadow;
const call = (method, path, user, body) => handle({ method, path, user, body });

beforeEach(() => {
  const store = createStore();
  store.addMember('harbour', 'u-1', 'owner');
  store.addMember('harbour', 'u-2', 'editor');
  store.addMember('harbour', 'u-3', 'viewer');
  store.addMember('meadow', 'u-30', 'owner');
  store.addMember('meadow', 'u-31', 'editor');
  // In both teams, with a different role in each.
  store.addMember('harbour', 'u-5', 'viewer');
  store.addMember('meadow', 'u-5', 'owner');
  handle = createApp(store);
  harbour = call('POST', '/teams/harbour/notes', 'u-1', { title: 'Plan', text: 'One' }).body.id;
  meadow = call('POST', '/teams/meadow/notes', 'u-30', { title: 'Seeds', text: 'Ten' }).body.id;
});

const stored = () => call('GET', `/teams/harbour/notes/${harbour}`, 'u-1').body;

test('nobody changes the note of another team through their own', () => {
  const before = stored();
  for (const user of ['u-31', 'u-30', 'u-5']) {
    const answer = call('PATCH', `/teams/meadow/notes/${harbour}`, user, { title: 'Mine', text: 'Gone' });
    assert.equal(answer.status, 404, user);
    assert.deepEqual(stored(), before, user);
  }
});

test('the answer does not tell that the note exists elsewhere', () => {
  const other = call('PATCH', `/teams/meadow/notes/${harbour}`, 'u-31', { text: 'x' });
  const none = call('PATCH', '/teams/meadow/notes/n999', 'u-31', { text: 'x' });
  assert.deepEqual(other, none);
});

test('a role in one team does not count in another', () => {
  assert.equal(call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-5', { text: 'x' }).status, 403);
  assert.equal(call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-31', { text: 'x' }).status, 404);
  assert.equal(stored().text, 'One');
});

test('editors and owners still change the notes of their team', () => {
  const edited = call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-2', { text: 'Two' });
  assert.equal(edited.status, 200);
  assert.deepEqual([edited.body.title, edited.body.text, edited.body.changedBy], ['Plan', 'Two', 'u-2']);
  assert.equal(call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-1', { title: 'New plan' }).body.title, 'New plan');
  assert.equal(call('PATCH', `/teams/meadow/notes/${meadow}`, 'u-5', { text: 'Six' }).status, 200);
  assert.equal(stored().title, 'New plan');
});

test('reading and removing stay inside the team', () => {
  assert.equal(call('GET', `/teams/meadow/notes/${harbour}`, 'u-31').status, 404);
  assert.equal(call('DELETE', `/teams/meadow/notes/${harbour}`, 'u-30').status, 404);
  assert.equal(stored().text, 'One');
  assert.equal(call('DELETE', `/teams/harbour/notes/${harbour}`, 'u-2').status, 403);
  assert.equal(call('DELETE', `/teams/harbour/notes/${harbour}`, 'u-1').status, 204);
});

test('viewers and bad values are still refused', () => {
  assert.equal(call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-3', { text: 'x' }).status, 403);
  assert.equal(call('PATCH', `/teams/harbour/notes/${harbour}`, 'u-2', { title: '' }).status, 400);
});
