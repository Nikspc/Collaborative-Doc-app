const mongoose = require('mongoose');
const config = require('../config');
const { getAccess } = require('../utils/access');
const { httpError } = require('../utils/httpError');
const User = require('../models/User');
const Document = require('../models/Document');

const POPULATE = 'owner sharedWith.user attachments.uploadedBy';

const publicUser = (u) => ({ id: u._id.toString(), username: u.username, createdAt: u.createdAt });
const publicAttachment = (a) => ({
  id: a._id.toString(),
  filename: a.filename,
  mimetype: a.mimetype,
  size: a.size,
  uploadedBy: { id: a.uploadedBy._id.toString(), username: a.uploadedBy.username },
  createdAt: a.createdAt,
});
const publicDoc = (d) => ({
  id: d._id.toString(),
  title: d.title,
  content: d.content,
  owner: { id: d.owner._id.toString(), username: d.owner.username },
  sharedWith: d.sharedWith.map((s) => ({
    user: { id: s.user._id.toString(), username: s.user.username },
    role: s.role,
  })),
  attachments: d.attachments.map(publicAttachment),
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
});

const byUsername = (username) =>
  User.findOne({ username: new RegExp(`^${String(username).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });

const api = {
  async init() {
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.mongoUri);
    console.log('[db] MongoDB connected');
    return api;
  },

  async createUser({ username, passwordHash }) {
    const u = await User.create({ username, passwordHash });
    return publicUser(u);
  },

  async getUserByUsername(username) {
    return byUsername(username);
  },

  async getUserById(id) {
    const u = await User.findById(id).lean();
    return u ? publicUser(u) : null;
  },

  async searchUsers(q) {
    const re = new RegExp(String(q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({ username: re }).limit(10).lean();
    return users.map(publicUser);
  },

  async createDocument({ ownerId, title, content }) {
    const d = await Document.create({ owner: ownerId, title: title || 'Untitled document', content: content || '' });
    return publicDoc(await d.populate(POPULATE));
  },

  async getDocumentById(id) {
    const d = await Document.findById(id).populate(POPULATE);
    return d ? publicDoc(d) : null;
  },

  async listDocumentsForUser(userId) {
    const docs = await Document.find({
      $or: [{ owner: userId }, { 'sharedWith.user': userId }],
    })
      .populate(POPULATE)
      .sort({ updatedAt: -1 });
    return docs.map((d) => ({ ...publicDoc(d), access: getAccess(publicDoc(d), userId) }));
  },

  async updateDocument(id, { title, content }) {
    const d = await Document.findById(id);
    if (!d) throw httpError(404, 'Document not found');
    if (title !== undefined) d.title = title;
    if (content !== undefined) d.content = content;
    await d.save();
    return publicDoc(await d.populate(POPULATE));
  },

  async deleteDocument(id) {
    const r = await Document.findByIdAndDelete(id);
    if (!r) throw httpError(404, 'Document not found');
  },

  async addShare(docId, ownerId, username, role) {
    const d = await Document.findById(docId);
    if (!d) throw httpError(404, 'Document not found');
    if (d.owner.toString() !== String(ownerId)) throw httpError(403, 'Only the owner can share this document');
    const target = await byUsername(username);
    if (!target) throw httpError(404, `User "${username}" not found`);
    if (target._id.toString() === d.owner.toString()) throw httpError(400, 'Cannot share a document with its owner');
    const existing = d.sharedWith.find((s) => s.user.toString() === target._id.toString());
    if (existing) existing.role = role;
    else d.sharedWith.push({ user: target._id, role });
    await d.save();
    return publicDoc(await d.populate(POPULATE));
  },

  async removeShare(docId, ownerId, username) {
    const d = await Document.findById(docId);
    if (!d) throw httpError(404, 'Document not found');
    if (d.owner.toString() !== String(ownerId)) throw httpError(403, 'Only the owner can manage sharing');
    const target = await byUsername(username);
    if (!target) throw httpError(404, `User "${username}" not found`);
    d.sharedWith = d.sharedWith.filter((s) => s.user.toString() !== target._id.toString());
    await d.save();
    return publicDoc(await d.populate(POPULATE));
  },

  async addAttachment(docId, meta) {
    const d = await Document.findById(docId);
    if (!d) throw httpError(404, 'Document not found');
    d.attachments.push({
      filename: meta.filename,
      storedName: meta.storedName,
      mimetype: meta.mimetype,
      size: meta.size,
      uploadedBy: meta.uploadedById,
    });
    await d.save();
    await d.populate(POPULATE);
    return publicAttachment(d.attachments[d.attachments.length - 1]);
  },

  async listAttachments(docId) {
    const d = await Document.findById(docId).populate(POPULATE).lean();
    return d ? d.attachments.map(publicAttachment) : [];
  },

  async getAttachment(docId, attId) {
    const d = await Document.findById(docId).populate(POPULATE);
    const a = d ? d.attachments.id(attId) : null;
    return a ? { ...publicAttachment(a), storedName: a.storedName } : null;
  },

  async deleteAttachment(docId, attId) {
    const d = await Document.findById(docId);
    if (!d) throw httpError(404, 'Document not found');
    const a = d.attachments.id(attId);
    if (!a) throw httpError(404, 'Attachment not found');
    a.deleteOne();
    await d.save();
  },
};

module.exports = { init: api.init, api };
