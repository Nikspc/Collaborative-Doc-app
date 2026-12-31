const fs = require('fs');
const path = require('path');
const config = require('../config');
const ids = require('../utils/ids');
const { getAccess } = require('../utils/access');
const { httpError } = require('../utils/httpError');

let db = null;
const dbFile = () => path.join(config.dataDir, 'db.json');

function persist() {
  const tmp = dbFile() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, dbFile());
}

const publicUser = (u) => ({ id: u.id, username: u.username, createdAt: u.createdAt });
const publicAttachment = (a) => ({
  id: a.id,
  filename: a.filename,
  mimetype: a.mimetype,
  size: a.size,
  uploadedBy: { id: a.uploadedById, username: a.uploadedByName },
  createdAt: a.createdAt,
});
const publicDoc = (d) => ({
  id: d.id,
  title: d.title,
  content: d.content,
  owner: { id: d.ownerId, username: d.ownerName },
  sharedWith: (d.sharedWith || []).map((s) => ({
    user: { id: s.userId, username: s.userName },
    role: s.role,
  })),
  attachments: (d.attachments || []).map(publicAttachment),
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
});

const api = {
  async init() {
    fs.mkdirSync(config.dataDir, { recursive: true });
    if (fs.existsSync(dbFile())) {
      try {
        db = JSON.parse(fs.readFileSync(dbFile(), 'utf8'));
      } catch (e) {
        console.error('[db] could not parse db.json, starting fresh:', e.message);
        db = { users: [], documents: [] };
      }
    } else {
      db = { users: [], documents: [] };
      persist();
    }
    if (!Array.isArray(db.users)) db.users = [];
    if (!Array.isArray(db.documents)) db.documents = [];
    return api;
  },

  async createUser({ username, passwordHash }) {
    const u = { id: ids(), username, passwordHash, createdAt: new Date().toISOString() };
    db.users.push(u);
    persist();
    return publicUser(u);
  },

  getUserByUsername(username) {
    return (
      db.users.find(
        (u) => u.username.toLowerCase() === String(username || '').toLowerCase()
      ) || null
    );
  },

  async getUserById(id) {
    const u = db.users.find((x) => x.id === id);
    return u ? publicUser(u) : null;
  },

  async searchUsers(q) {
    const needle = String(q || '').toLowerCase();
    return db.users
      .filter((u) => u.username.toLowerCase().includes(needle))
      .slice(0, 10)
      .map(publicUser);
  },

  async createDocument({ ownerId, title, content }) {
    const owner = db.users.find((u) => u.id === ownerId);
    if (!owner) throw httpError(404, 'Owner not found');
    const now = new Date().toISOString();
    const d = {
      id: ids(),
      title: title || 'Untitled document',
      content: content || '',
      ownerId,
      ownerName: owner.username,
      sharedWith: [],
      attachments: [],
      createdAt: now,
      updatedAt: now,
    };
    db.documents.push(d);
    persist();
    return publicDoc(d);
  },

  async getDocumentById(id) {
    const d = db.documents.find((x) => x.id === id);
    return d ? publicDoc(d) : null;
  },

  async listDocumentsForUser(userId) {
    return db.documents
      .map(publicDoc)
      .filter((d) => getAccess(d, userId))
      .map((d) => ({ ...d, access: getAccess(d, userId) }))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  },

  async updateDocument(id, { title, content }) {
    const d = db.documents.find((x) => x.id === id);
    if (!d) throw httpError(404, 'Document not found');
    if (title !== undefined) d.title = title;
    if (content !== undefined) d.content = content;
    d.updatedAt = new Date().toISOString();
    persist();
    return publicDoc(d);
  },

  async deleteDocument(id) {
    const i = db.documents.findIndex((x) => x.id === id);
    if (i === -1) throw httpError(404, 'Document not found');
    db.documents.splice(i, 1);
    persist();
  },

  async addShare(docId, ownerId, username, role) {
    const d = db.documents.find((x) => x.id === docId);
    if (!d) throw httpError(404, 'Document not found');
    if (d.ownerId !== ownerId) throw httpError(403, 'Only the owner can share this document');
    const target = db.users.find(
      (u) => u.username.toLowerCase() === String(username || '').toLowerCase()
    );
    if (!target) throw httpError(404, `User "${username}" not found`);
    if (target.id === d.ownerId) throw httpError(400, 'Cannot share a document with its owner');
    const existing = d.sharedWith.find((s) => s.userId === target.id);
    if (existing) existing.role = role;
    else d.sharedWith.push({ userId: target.id, userName: target.username, role });
    d.updatedAt = new Date().toISOString();
    persist();
    return publicDoc(d);
  },

  async removeShare(docId, ownerId, username) {
    const d = db.documents.find((x) => x.id === docId);
    if (!d) throw httpError(404, 'Document not found');
    if (d.ownerId !== ownerId) throw httpError(403, 'Only the owner can manage sharing');
    const target = db.users.find(
      (u) => u.username.toLowerCase() === String(username || '').toLowerCase()
    );
    if (!target) throw httpError(404, `User "${username}" not found`);
    d.sharedWith = d.sharedWith.filter((s) => s.userId !== target.id);
    d.updatedAt = new Date().toISOString();
    persist();
    return publicDoc(d);
  },

  async addAttachment(docId, meta) {
    const d = db.documents.find((x) => x.id === docId);
    if (!d) throw httpError(404, 'Document not found');
    const uploader = db.users.find((u) => u.id === meta.uploadedById);
    const a = {
      id: ids(),
      filename: meta.filename,
      storedName: meta.storedName,
      mimetype: meta.mimetype,
      size: meta.size,
      uploadedById: meta.uploadedById,
      uploadedByName: uploader ? uploader.username : 'unknown',
      createdAt: new Date().toISOString(),
    };
    d.attachments.push(a);
    d.updatedAt = new Date().toISOString();
    persist();
    return publicAttachment(a);
  },

  async listAttachments(docId) {
    const d = db.documents.find((x) => x.id === docId);
    return d ? d.attachments.map(publicAttachment) : [];
  },

  async getAttachment(docId, attId) {
    const d = db.documents.find((x) => x.id === docId);
    const a = d ? d.attachments.find((x) => x.id === attId) : null;
    // storedName is internal metadata needed by the download route.
    return a ? { ...publicAttachment(a), storedName: a.storedName } : null;
  },

  async deleteAttachment(docId, attId) {
    const d = db.documents.find((x) => x.id === docId);
    if (!d) throw httpError(404, 'Document not found');
    const i = d.attachments.findIndex((x) => x.id === attId);
    if (i === -1) throw httpError(404, 'Attachment not found');
    const [a] = d.attachments.splice(i, 1);
    try {
      fs.unlinkSync(path.join(config.uploadsDir, a.storedName));
    } catch (e) {
      /* file already gone - fine */
    }
    persist();
  },
};

module.exports = { init: api.init, api };
