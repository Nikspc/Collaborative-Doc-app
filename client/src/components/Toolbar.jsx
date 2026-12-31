function Btn({ onClick, active, disabled, title, children }) {
  return (
    <button
      type="button"
      className={active ? 'tool active' : 'tool'}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      title={title}
    >
      {children}
    </button>
  );
}

export default function Toolbar({ editor, disabled }) {
  if (!editor) return null;
  const d = disabled || editor.isEditable === false;
  return (
    <div className="toolbar">
      <Btn title="Bold (Ctrl+B)" active={editor.isActive('bold')} disabled={d}
        onClick={() => editor.chain().focus().toggleBold().run()}>
        <strong>B</strong>
      </Btn>
      <Btn title="Italic (Ctrl+I)" active={editor.isActive('italic')} disabled={d}
        onClick={() => editor.chain().focus().toggleItalic().run()}>
        <em>I</em>
      </Btn>
      <Btn title="Underline (Ctrl+U)" active={editor.isActive('underline')} disabled={d}
        onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <u>U</u>
      </Btn>
      <span className="tool-sep" />
      <Btn title="Heading 1" active={editor.isActive('heading', { level: 1 })} disabled={d}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}>
        H1
      </Btn>
      <Btn title="Heading 2" active={editor.isActive('heading', { level: 2 })} disabled={d}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
        H2
      </Btn>
      <Btn title="Heading 3" active={editor.isActive('heading', { level: 3 })} disabled={d}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
        H3
      </Btn>
      <span className="tool-sep" />
      <Btn title="Bulleted list" active={editor.isActive('bulletList')} disabled={d}
        onClick={() => editor.chain().focus().toggleBulletList().run()}>
        • List
      </Btn>
      <Btn title="Numbered list" active={editor.isActive('orderedList')} disabled={d}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        1. List
      </Btn>
      <span className="tool-sep" />
      <Btn title="Undo" disabled={d} onClick={() => editor.chain().focus().undo().run()}>
        ↺
      </Btn>
      <Btn title="Redo" disabled={d} onClick={() => editor.chain().focus().redo().run()}>
        ↻
      </Btn>
    </div>
  );
}
