import { forbidden, notFound } from './errors.js';

const rank = { viewer: 1, editor: 2, owner: 3 };

// Lets a member with at least this role pass.
export function requireRole(store, team, user, role) {
  const own = store.roleOf(team, user);
  if (!own) throw notFound();
  if (rank[own] < rank[role]) throw forbidden();
}
