/**
 * Minimal, dependency-free Markdown -> HTML converter for document import.
 * Supports: headings (#..####), bold **, italic *, strikethrough ~~,
 * inline code `, unordered lists (- / *), ordered lists (1. / 1)), <hr>.
 * All input is HTML-escaped before inline formatting is applied.
 */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inline(s) {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>');
}

function mdToHtml(md) {
  const lines = String(md || '')
    .replace(/\r\n?/g, '\n')
    .split('\n');
  const html = [];
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) { html.push('</ul>'); inUl = false; }
    if (inOl) { html.push('</ol>'); inOl = false; }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { closeLists(); continue; }
    let m;
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) {
      closeLists();
      const level = m[1].length;
      html.push(`<h${level}>${inline(m[2].trim())}</h${level}>`);
    } else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      if (!inUl) { closeLists(); html.push('<ul>'); inUl = true; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      if (!inOl) { closeLists(); html.push('<ol>'); inOl = true; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if (/^([-*_])\1{2,}$/.test(line.trim())) {
      closeLists();
      html.push('<hr>');
    } else {
      closeLists();
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  closeLists();
  return html.join('\n');
}

/** Plain text -> paragraphs; single newlines become <br>. */
function textToHtml(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/**
 * Normalise HTML produced by mammoth (docx -> HTML) to the subset the editor supports.
 * Keeps: p, h1-h3, strong, em, u, s, ol, ul, li, br, blockquote, code, pre, hr.
 * h4-h6 collapse to h3; tables lose their scaffolding but keep cell paragraphs;
 * links keep their text; images are dropped (no image node in the editor schema).
 */
function docxHtmlToEditorHtml(html) {
  let out = String(html || '');
  out = out.replace(/<h[4-6][^>]*>/gi, '<h3>').replace(/<\/h[4-6]>/gi, '</h3>');
  out = out
    .replace(/<\/?(table|thead|tbody|tfoot|tr|td|th)[^>]*>/gi, '')
    .replace(/<a[^>]*>([\s\S]*?)<\/a>/gi, '$1')
    .replace(/<img[^>]*>/gi, '');
  const allowed = new Set([
    'p', 'h1', 'h2', 'h3', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li',
    'br', 'blockquote', 'code', 'pre', 'hr',
  ]);
  out = out.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (m, tag) =>
    allowed.has(tag.toLowerCase()) ? m : ''
  );
  return out;
}

module.exports = { mdToHtml, textToHtml, escapeHtml, docxHtmlToEditorHtml };
