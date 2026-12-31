/**
 * Returns the caller's access level on a (normalized) document:
 * 'owner' | 'editor' | 'viewer' | null (no access).
 */
function getAccess(doc, userId) {
  if (!doc || !userId) return null;
  if (String(doc.owner.id) === String(userId)) return 'owner';
  const share = (doc.sharedWith || []).find(
    (s) => String(s.user && s.user.id) === String(userId)
  );
  return share ? share.role : null;
}

module.exports = { getAccess };
