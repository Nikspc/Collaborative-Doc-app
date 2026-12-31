import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Use an isolated temp data dir and the JSON store before importing the app.
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'collabdocs-test-'));
process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'collabdocs-test-uploads-'));
process.env.JWT_SECRET = 'test-secret';
process.env.MONGODB_URI = '';

const db = require('../src/db');
const createApp = require('../src/app');

let app;

beforeAll(async () => {
  await db.init();
  app = createApp();
});

afterAll(() => {
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true });
  fs.rmSync(process.env.UPLOADS_DIR, { recursive: true, force: true });
});

async function register(username) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, password: 'password123' });
  expect(res.status).toBe(201);
  return res.body.token;
}

const as = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

describe('auth', () => {
  it('registers and logs in users', async () => {
    const alice = await register('alice');
    expect(alice).toBeTruthy();
    const login = await request(app)
      .post('/api/auth/login')
      .send({ username: 'alice', password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.user.username).toBe('alice');
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ username: 'alice', password: 'wrong' });
    expect(bad.status).toBe(401);
  });

  it('rejects duplicate usernames and unauthenticated access', async () => {
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ username: 'alice', password: 'password123' });
    expect(dup.status).toBe(409);
    const noauth = await request(app).get('/api/documents');
    expect(noauth.status).toBe(401);
  });
});

describe('documents, sharing and persistence', () => {
  let alice, bob, carol;
  let docId;

  it('creates a document owned by alice', async () => {
    alice = await register('owner1');
    bob = await register('bob1');
    carol = await register('viewer1');

    const res = await request(app)
      .post('/api/documents')
      .set(as(alice))
      .send({ title: 'Spec', content: '<h1>Hello</h1><p>First paragraph</p>' });
    expect(res.status).toBe(201);
    expect(res.body.document.access === undefined).toBe(true);
    docId = res.body.document.id;
  });

  it('owner can rename and the change persists', async () => {
    const res = await request(app)
      .patch(`/api/documents/${docId}`)
      .set(as(alice))
      .send({ title: 'Spec v2' });
    expect(res.status).toBe(200);
    expect(res.body.document.title).toBe('Spec v2');

    const fetched = await request(app).get(`/api/documents/${docId}`).set(as(alice));
    expect(fetched.body.document.title).toBe('Spec v2');
    expect(fetched.body.document.content).toContain('First paragraph');
    expect(fetched.body.access).toBe('owner');
  });

  it('enforces sharing: editor can write, viewer cannot, stranger gets 403', async () => {
    const shareBob = await request(app)
      .post(`/api/documents/${docId}/share`)
      .set(as(alice))
      .send({ username: 'bob1', role: 'editor' });
    expect(shareBob.status).toBe(200);

    const shareCarol = await request(app)
      .post(`/api/documents/${docId}/share`)
      .set(as(alice))
      .send({ username: 'viewer1', role: 'viewer' });
    expect(shareCarol.status).toBe(200);

    const bobList = await request(app).get('/api/documents').set(as(bob));
    const bobDoc = bobList.body.documents.find((d) => d.id === docId);
    expect(bobDoc).toBeTruthy();
    expect(bobDoc.access).toBe('editor');

    const bobEdit = await request(app)
      .patch(`/api/documents/${docId}`)
      .set(as(bob))
      .send({ content: '<p>edited by bob</p>' });
    expect(bobEdit.status).toBe(200);

    const carolEdit = await request(app)
      .patch(`/api/documents/${docId}`)
      .set(as(carol))
      .send({ content: '<p>sneaky</p>' });
    expect(carolEdit.status).toBe(403);

    const stranger = await register('stranger1');
    const forbidden = await request(app).get(`/api/documents/${docId}`).set(as(stranger));
    expect(forbidden.status).toBe(403);
  });

  it('revoking access removes the document from the shared list', async () => {
    const revoke = await request(app)
      .delete(`/api/documents/${docId}/share/bob1`)
      .set(as(alice));
    expect(revoke.status).toBe(200);

    const bobList = await request(app).get('/api/documents').set(as(bob));
    expect(bobList.body.documents.find((d) => d.id === docId)).toBeUndefined();
  });
});

describe('file import and attachments', () => {
  let alice, docId;

  it('imports a .txt file into a new editable document', async () => {
    alice = await register('importer');
    const res = await request(app)
      .post('/api/documents/import')
      .set(as(alice))
      .attach('file', Buffer.from('Line one\n\nLine two with **stars**'), 'notes.txt');
    expect(res.status).toBe(201);
    expect(res.body.document.title).toBe('notes');
    expect(res.body.document.content).toContain('<p>Line one</p>');
    expect(res.body.document.content).toContain('Line two');
    docId = res.body.document.id;
  });

  it('imports a .docx file preserving headings and lists', async () => {
    const docxPath = path.join(__dirname, '..', '..', 'samples', 'demo-import.docx');
    const res = await request(app)
      .post('/api/documents/import')
      .set(as(alice))
      .attach('file', docxPath);
    expect(res.status).toBe(201);
    const html = res.body.document.content;
    expect(html).toContain('Quarterly Launch Plan');
    // Formatting survives: the docx contains bullets and a numbered list.
    expect(/<li>/.test(html)).toBe(true);
    expect(/<(ul|ol)>/.test(html)).toBe(true);
    // Sanitizer: no scripts, no images, only the allowed tags.
    expect(html).not.toMatch(/<script|onerror|<img/i);
  });

  it('rejects unsupported import types', async () => {
    const res = await request(app)
      .post('/api/documents/import')
      .set(as(alice))
      .attach('file', Buffer.from('MZ'), 'evil.exe');
    expect(res.status).toBe(400);
  });

  it('uploads, lists and downloads an attachment with access control', async () => {
    const up = await request(app)
      .post(`/api/documents/${docId}/attachments`)
      .set(as(alice))
      .attach('file', Buffer.from('attachment-bytes'), 'report.txt');
    expect(up.status).toBe(201);
    const attId = up.body.attachment.id;

    const list = await request(app)
      .get(`/api/documents/${docId}/attachments`)
      .set(as(alice));
    expect(list.body.attachments).toHaveLength(1);

    const dl = await request(app)
      .get(`/api/documents/${docId}/attachments/${attId}/download`)
      .set(as(alice))
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(dl.status).toBe(200);
    expect(dl.body.toString()).toBe('attachment-bytes');

    const stranger = await register('stranger2');
    const denied = await request(app)
      .get(`/api/documents/${docId}/attachments/${attId}/download`)
      .set(as(stranger));
    expect(denied.status).toBe(403);
  });
});
