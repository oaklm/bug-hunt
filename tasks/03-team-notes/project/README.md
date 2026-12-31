# Team notes

Notes that a team shares. `createApp(store)` returns `handle({ method, path, user, body })`, which answers `{ status, body }`. The web server in front of it has already checked who `user` is.

| Route | Who |
| --- | --- |
| `GET /teams/:team/notes` | every member |
| `POST /teams/:team/notes` | editors and owners |
| `GET /teams/:team/notes/:note` | every member |
| `PATCH /teams/:team/notes/:note` | editors and owners |
| `DELETE /teams/:team/notes/:note` | owners |

- Somebody who is not in a team gets 404 for everything in it, as if it did not exist.
- A member without the right role gets 403.
- One person can be in several teams, with a different role in each.

Run the tests with `npm test`.
