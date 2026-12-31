import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api';

function formatSize(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AttachmentsPanel({ docId, access, onClose }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const canWrite = access !== 'viewer';
  const isOwner = access === 'owner';

  const load = useCallback(async () => {
    try {
      const res = await api.listAttachments(docId);
      setItems(res.attachments);
    } catch (e) {
      setError(e.message);
    }
  }, [docId]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (file) => {
    setBusy(true);
    setError('');
    try {
      await api.uploadAttachment(docId, file);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const download = async (att) => {
    try {
      const { blob, filename } = await api.downloadAttachment(docId, att.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (att) => {
    setError('');
    try {
      await api.deleteAttachment(docId, att.id);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>Attachments</h3>
          <button className="btn ghost" onClick={onClose}>✕</button>
        </div>
        <p className="muted">
          Files are stored with the document. Anyone with access to the document can download them.
        </p>

        {canWrite && (
          <button className="btn secondary block" onClick={() => fileRef.current?.click()} disabled={busy}>
            Upload attachment
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = '';
          }}
        />

        {error && <div className="error-box">{error}</div>}

        {items.length === 0 ? (
          <p className="muted">No attachments yet.</p>
        ) : (
          <ul className="attach-list">
            {items.map((a) => (
              <li key={a.id}>
                <div className="attach-info">
                  <strong>{a.filename}</strong>
                  <span className="muted">
                    {formatSize(a.size)} · by {a.uploadedBy.username}
                  </span>
                </div>
                <div className="attach-actions">
                  <button className="btn tiny" onClick={() => download(a)}>Download</button>
                  {isOwner && (
                    <button className="btn tiny ghost danger" onClick={() => remove(a)}>Delete</button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
