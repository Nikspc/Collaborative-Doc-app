import { useEffect, useState } from 'react';
import { api } from '../api';

export default function ShareDialog({ doc, access, onClose, onChanged }) {
  const isOwner = access === 'owner';
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('viewer');
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!username.trim()) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.searchUsers(username.trim());
        setSuggestions(res.users.filter((u) => u.username !== doc.owner.username));
      } catch {
        setSuggestions([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [username, doc.owner.username]);

  const add = async (e) => {
    e.preventDefault();
    if (!username.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.share(doc.id, { username: username.trim(), role });
      onChanged(res.document);
      setUsername('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (u) => {
    setError('');
    try {
      const res = await api.unshare(doc.id, u);
      onChanged(res.document);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Share “{doc.title || 'Untitled document'}”</h3>
          <button className="btn ghost" onClick={onClose}>✕</button>
        </div>

        <p className="muted">
          {isOwner
            ? 'Grant access to another user. Editors can change the document; viewers can only read it.'
            : 'People with access to this document.'}
        </p>

        {isOwner && (
          <form className="share-form" onSubmit={add}>
            <input
              list="user-suggestions"
              placeholder="Username (e.g. bob)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <datalist id="user-suggestions">
              {suggestions.map((u) => (
                <option key={u.id} value={u.username} />
              ))}
            </datalist>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="viewer">Can view</option>
              <option value="editor">Can edit</option>
            </select>
            <button className="btn primary" type="submit" disabled={busy || !username.trim()}>
              Add
            </button>
          </form>
        )}

        {error && <div className="error-box">{error}</div>}

        <ul className="share-list">
          <li>
            <span>{doc.owner.username}</span>
            <span className="badge owner">Owner</span>
          </li>
          {(doc.sharedWith || []).map((s) => (
            <li key={s.user.id}>
              <span>{s.user.username}</span>
              <span className="share-right">
                <span className={`badge ${s.role}`}>
                  {s.role === 'editor' ? 'Can edit' : 'Can view'}
                </span>
                {isOwner && (
                  <button className="btn tiny ghost danger" onClick={() => remove(s.user.username)}>
                    Remove
                  </button>
                )}
              </span>
            </li>
          ))}
          {(doc.sharedWith || []).length === 0 && (
            <li className="muted">Not shared with anyone else yet.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
