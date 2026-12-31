import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function DocCard({ doc, onOpen, onDelete }) {
  return (
    <div className="doc-card" onClick={() => onOpen(doc.id)}>
      <div className="doc-card-title">{doc.title || 'Untitled document'}</div>
      <div className="doc-card-meta">
        {doc.access === 'owner' ? 'Owned by you' : `Shared by ${doc.owner.username}`}
        {' · '}
        {formatDate(doc.updatedAt)}
      </div>
      <div className="doc-card-footer">
        <span className={`badge ${doc.access}`}>
          {doc.access === 'owner' ? 'Owner' : doc.access === 'editor' ? 'Can edit' : 'Can view'}
        </span>
        {doc.access === 'owner' && (
          <button
            className="btn tiny ghost danger"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(doc);
            }}
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}

export default function Dashboard({ onOpen }) {
  const { user, logout } = useAuth();
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listDocuments();
      setDocs(res.documents);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createDoc = async () => {
    setBusy(true);
    try {
      const res = await api.createDocument({ title: 'Untitled document', content: '' });
      onOpen(res.document.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (file) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.importFile(file);
      onOpen(res.document.id);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeDoc = async (doc) => {
    if (!window.confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
    try {
      await api.deleteDocument(doc.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const all = docs || [];
  const needle = q.trim().toLowerCase();
  const filtered = all
    .filter((d) =>
      tab === 'all' ? true : tab === 'owned' ? d.access === 'owner' : d.access !== 'owner'
    )
    .filter((d) => !needle || d.title.toLowerCase().includes(needle));
  const owned = filtered.filter((d) => d.access === 'owner');
  const shared = filtered.filter((d) => d.access !== 'owner');

  return (
    <div className="dashboard">
      <header className="app-header">
        <div className="brand small">
          <div className="brand-mark">C</div>
          <span>CollabDocs</span>
        </div>
        <div className="header-actions">
          <span className="user-chip">{user.username}</span>
          <button className="btn ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="dashboard-toolbar">
          <div>
            <h2>Your documents</h2>
            <p className="muted">Create, edit, import and share documents.</p>
          </div>
          <div className="toolbar-actions">
            <button className="btn secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
              Import file
            </button>
            <button className="btn primary" onClick={createDoc} disabled={busy}>
              New document
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.markdown,.docx"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importFile(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="dashboard-controls">
          <div className="tabs inline">
            {[
              ['all', `All (${all.length})`],
              ['owned', `Owned (${all.filter((d) => d.access === 'owner').length})`],
              ['shared', `Shared with me (${all.filter((d) => d.access !== 'owner').length})`],
            ].map(([key, label]) => (
              <button
                key={key}
                className={tab === key ? 'tab active' : 'tab'}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            className="search"
            placeholder="Search titles…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>

        {error && <div className="error-box">{error}</div>}

        {docs === null ? (
          <div className="muted">Loading documents…</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p>No documents here yet.</p>
            <p className="muted">
              Click <strong>New document</strong> or import a .txt / .md / .docx file to get started.
            </p>
          </div>
        ) : (
          <>
            {owned.length > 0 && (
              <section>
                <h3>Owned by you</h3>
                <div className="doc-grid">
                  {owned.map((d) => (
                    <DocCard key={d.id} doc={d} onOpen={onOpen} onDelete={removeDoc} />
                  ))}
                </div>
              </section>
            )}
            {shared.length > 0 && (
              <section>
                <h3>Shared with you</h3>
                <div className="doc-grid">
                  {shared.map((d) => (
                    <DocCard key={d.id} doc={d} onOpen={onOpen} onDelete={removeDoc} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        <p className="hint">
          Import supports <strong>.txt</strong>, <strong>.md</strong> and <strong>.docx</strong> files.
          Attachments (images, PDFs, text files, …) can be added to any document you can edit.
        </p>
      </main>
    </div>
  );
}
