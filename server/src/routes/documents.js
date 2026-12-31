const express = require('express');
const fs = require('fs');
const path = require('path');
const mammoth = require('mammoth');
const db = require('../db');
const { auth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { getAccess } = require('../utils/access');
const { httpError } = require('../utils/httpError');
const { mdToHtml, textToHtml, docxHtmlToEditorHtml } = require('../utils/markdown');
const config = require('../config');

const router = express.Router();
router.use(auth);

const store = () => db.getStore();

/** Load the document and attach req.access = owner | editor | viewer (403 if none). */
async function loadDoc(req, res, next) {
  try {
    const doc = await store().getDocumentById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const access = getAccess(doc, req.user.id);
    if (!access) return res.status(403).json({ error: 'You do not have access to this document' });
    req.doc = doc;
    req.access = access;
    next();
  } catch (e) {
    next(e);
  }
}

const canWrite = (req, res, next) => {
  if (req.access === 'viewer') {
    return res.status(403).json({ error: 'Viewers cannot edit this document' });
  }
  next();
};

const ownerOnly = (req, res, next) => {
  if (req.access !== 'owner') {
    return res.status(403).json({ error: 'Only the document owner can do this' });
  }
  next();
};

function validateTitle(title) {
  if (typeof title !== 'string' || !title.trim()) {
    throw httpError(400, 'Title must be a non-empty string');
  }
  if (title.length > 200) throw httpError(400, 'Title must be 200 characters or fewer');
  return title.trim();
}

function validateContent(content) {
  if (typeof content !== 'string') throw httpError(400, 'Content must be a string');
  if (content.length > config.maxContentChars) {
    throw httpError(400, `Content is too large (max ${config.maxContentChars} characters)`);
  }
  return content;
}

/** GET /api/documents — documents I own + documents shared with me. */
router.get('/', async (req, res, next) => {
  try {
    const documents = await store().listDocumentsForUser(req.user.id);
    res.json({ documents });
  } catch (e) {
    next(e);
  }
});

/** POST /api/documents — create a new owned document. */
router.post('/', async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    const doc = await store().createDocument({
      ownerId: req.user.id,
      title: title === undefined ? 'Untitled document' : validateTitle(title),
      content: content === undefined ? '' : validateContent(content),
    });
    res.status(201).json({ document: doc });
  } catch (e) {
    next(e);
  }
});

/**
 * POST /api/documents/import — turn an uploaded .txt / .md / .docx file into a document.
 * Optional query param `?docId=<id>` appends the converted content to an existing
 * document instead (requires editor/owner access).
 */
router.post('/import', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw httpError(400, 'No file uploaded');
    const ext = path.extname(req.file.originalname).toLowerCase();
    const buffer = fs.readFileSync(req.file.path);
    fs.unlink(req.file.path, () => {});

    let html = '';
    if (ext === '.txt') html = textToHtml(buffer.toString('utf8'));
    else if (ext === '.md' || ext === '.markdown') html = mdToHtml(buffer.toString('utf8'));
    else if (ext === '.docx') {
      // convertToHtml keeps headings/bold/lists; fall back to raw text if it yields nothing.
      const result = await mammoth.convertToHtml({ buffer });
      html = docxHtmlToEditorHtml(result.value);
      if (!html.trim()) html = textToHtml((await mammoth.extractRawText({ buffer })).value);
    } else {
      throw httpError(400, 'Unsupported file type. Supported: .txt, .md, .docx');
    }

    const base =
      path.basename(req.file.originalname, ext).replace(/[-_]+/g, ' ').trim() ||
      'Imported document';

    if (req.query.docId) {
      const target = await store().getDocumentById(String(req.query.docId));
      if (!target) throw httpError(404, 'Target document not found');
      const access = getAccess(target, req.user.id);
      if (!access) throw httpError(403, 'You do not have access to this document');
      if (access === 'viewer') throw httpError(403, 'Viewers cannot edit this document');
      const updated = await store().updateDocument(target.id, {
        content: `${target.content || ''}${target.content ? '<hr>' : ''}${html}`,
      });
      return res.json({ document: updated });
    }

    const doc = await store().createDocument({
      ownerId: req.user.id,
      title: base.slice(0, 200),
      content: html,
    });
    res.status(201).json({ document: doc });
  } catch (e) {
    next(e);
  }
});

/** GET /api/documents/:id */
router.get('/:id', loadDoc, (req, res) => {
  res.json({ document: req.doc, access: req.access });
});

/** PATCH /api/documents/:id — rename and/or update content (owner or editor). */
router.patch('/:id', loadDoc, canWrite, async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    const patch = {};
    if (title !== undefined) patch.title = validateTitle(title);
    if (content !== undefined) patch.content = validateContent(content);
    if (Object.keys(patch).length === 0) throw httpError(400, 'Nothing to update');
    const doc = await store().updateDocument(req.params.id, patch);
    res.json({ document: doc });
  } catch (e) {
    next(e);
  }
});

/** DELETE /api/documents/:id — owner only. */
router.delete('/:id', loadDoc, ownerOnly, async (req, res, next) => {
  try {
    await store().deleteDocument(req.params.id);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

/** POST /api/documents/:id/share — grant another user viewer/editor access (owner only). */
router.post('/:id/share', loadDoc, ownerOnly, async (req, res, next) => {
  try {
    const { username, role } = req.body || {};
    if (typeof username !== 'string' || !username.trim()) {
      throw httpError(400, 'username is required');
    }
    if (!['viewer', 'editor'].includes(role)) {
      throw httpError(400, "role must be 'viewer' or 'editor'");
    }
    const doc = await store().addShare(req.params.id, req.user.id, username.trim(), role);
    res.json({ document: doc });
  } catch (e) {
    next(e);
  }
});

/** DELETE /api/documents/:id/share/:username — revoke access (owner only). */
router.delete('/:id/share/:username', loadDoc, ownerOnly, async (req, res, next) => {
  try {
    const doc = await store().removeShare(req.params.id, req.user.id, req.params.username);
    res.json({ document: doc });
  } catch (e) {
    next(e);
  }
});

/** GET /api/documents/:id/attachments */
router.get('/:id/attachments', loadDoc, async (req, res, next) => {
  try {
    const attachments = await store().listAttachments(req.params.id);
    res.json({ attachments });
  } catch (e) {
    next(e);
  }
});

/** POST /api/documents/:id/attachments — upload an attachment (owner or editor). */
router.post('/:id/attachments', loadDoc, canWrite, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) throw httpError(400, 'No file uploaded');
    const attachment = await store().addAttachment(req.params.id, {
      filename: req.file.originalname,
      storedName: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size,
      uploadedById: req.user.id,
    });
    res.status(201).json({ attachment });
  } catch (e) {
    next(e);
  }
});

/** GET /api/documents/:id/attachments/:attId/download — access-checked download. */
router.get('/:id/attachments/:attId/download', loadDoc, async (req, res, next) => {
  try {
    const attachment = await store().getAttachment(req.params.id, req.params.attId);
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });
    res.download(path.join(config.uploadsDir, attachment.storedName), attachment.filename);
  } catch (e) {
    next(e);
  }
});

/** DELETE /api/documents/:id/attachments/:attId — owner only. */
router.delete('/:id/attachments/:attId', loadDoc, ownerOnly, async (req, res, next) => {
  try {
    await store().deleteAttachment(req.params.id, req.params.attId);
    res.status(204).end();
  } catch (e) {
    next(e);
  }
});

module.exports = router;
