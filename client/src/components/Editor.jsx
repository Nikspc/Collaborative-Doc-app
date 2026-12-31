import { useCallback, useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import { api } from '../api';
import { useAuth } from '../auth/AuthContext';
import Toolbar from './Toolbar';
import ShareDialog from './ShareDialog';
import AttachmentsPanel from './AttachmentsPanel';

export default function Editor({ docId, onBack, onDeleted }) {
  const { user } = useAuth();
  const [doc, setDoc] = useState(null);
  const [access, setAccess] = useState(null);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [saveState, setSaveState] = useState('saved'); // saved | saving | error
  const [savedAt, setSavedAt] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [attOpen, setAttOpen] = useState(false);

  const loadedRef = useRef(false);
  const lastSaved = useRef({ title: '', content: '' });
  const pending = useRef({});
  const timer = useRef(null);

  const saveNow = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const payload = { ...pending.current };
    if (!payload.title && !payload.content) {
      setSaveState('saved');
      return;
    }
    try {
      const res = await api.updateDocument(docId, payload);
      pending.current = {};
      lastSaved.current = { title: res.document.title, content: res.document.content };
      setTitle(res.document.title);
      setSaveState('saved');
      setSavedAt(new Date());
      setError('');
    } catch (e) {
      setSaveState('error');
      setError(e.message);
    }
  }, [docId]);

  const schedule = useCallback(() => {
    setSaveState('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(saveNow, 800);
  }, [saveNow]);

  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] } }), Underline],
    content: '',
    editable: false,
    onUpdate: ({ editor }) => {
      if (!loadedRef.current) return;
      const html = editor.getHTML();
      if (html === lastSaved.current.content) return;
      pending.current.content = html;
      schedule();
    },
  });

  // Fetch the document.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.getDocument(docId);
        if (cancelled) return;
        setDoc(res.document);
        setAccess(res.access);
        setTitle(res.document.title);
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [docId]);

  // Lock/unlock editing based on role.
  useEffect(() => {
    if (editor && access) editor.setOptions({ editable: access !== 'viewer' });
  }, [editor, access]);

  // Load saved content exactly once.
  useEffect(() => {
    if (editor && doc && !loadedRef.current) {
      loadedRef.current = true;
      editor.commands.setContent(doc.content || '');
      lastSaved.current = { title: doc.title, content: doc.content || '' };
    }
  }, [editor, doc]);

  const onTitleChange = (e) => {
    const v = e.target.value;
    setTitle(v);
    if (access === 'viewer') return;
    if (v.trim() && v !== lastSaved.current.title) pending.current.title = v;
    else delete pending.current.title;
    schedule();
  };

  const removeDoc = async () => {
    if (!window.confirm('Delete this document? This cannot be undone.')) return;
    try {
      await api.deleteDocument(docId);
      onDeleted();
    } catch (e) {
      setError(e.message);
    }
  };

  const isOwner = access === 'owner';
  const canEdit = access !== 'viewer' && access !== null;

  return (
    <div className="editor-page">
      <header className="editor-topbar">
        <button className="btn ghost" onClick={onBack}>← Documents</button>
        <input
          className="doc-title"
          value={title}
          onChange={onTitleChange}
          readOnly={!canEdit}
          placeholder="Untitled document"
        />
        <span className={`save-state ${saveState}`}>
          {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Save failed' : savedAt ? `Saved ${savedAt.toLocaleTimeString()}` : 'Saved'}
        </span>
        <div className="topbar-actions">
          <button className="btn secondary" onClick={() => setShareOpen(true)}>Share</button>
          <button className="btn secondary" onClick={() => setAttOpen(true)}>Attachments</button>
          {isOwner && (
            <button className="btn ghost danger" onClick={removeDoc}>Delete</button>
          )}
        </div>
      </header>

      {error && <div className="error-box page-error">{error}</div>}

      {!doc ? (
        <div className="muted editor-loading">Loading document…</div>
      ) : (
        <>
          <Toolbar editor={editor} disabled={!canEdit} />
          <div className="editor-body">
            <EditorContent editor={editor} />
          </div>
          <div className="editor-footer">
            {access === 'viewer' ? (
              <span className="badge viewer">Read-only — you have view access shared by {doc.owner.username}</span>
            ) : (
              <span className="muted">
                {isOwner ? 'You own this document' : `Editing as ${user.username} (editor access)`}
              </span>
            )}
            <span className="muted">
              Last updated {new Date(doc.updatedAt).toLocaleString()}
            </span>
          </div>
        </>
      )}

      {shareOpen && doc && (
        <ShareDialog
          doc={doc}
          access={access}
          onClose={() => setShareOpen(false)}
          onChanged={(updated) => setDoc(updated)}
        />
      )}
      {attOpen && <AttachmentsPanel docId={docId} access={access} onClose={() => setAttOpen(false)} />}
    </div>
  );
}
