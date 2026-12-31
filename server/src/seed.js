require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('./db');

const SEED_USERS = [
  ['alice', 'password123'],
  ['bob', 'password123'],
  ['carol', 'password123'],
];

const SAMPLE_CONTENT = `<h1>Welcome to CollabDocs</h1>
<p>This is a <strong>shared sample document</strong>. It demonstrates <em>rich text</em>, <u>formatting</u>, lists, sharing and file import.</p>
<h2>Things to try</h2>
<ul>
<li>Edit this text — <strong>Bob</strong> has editor access, so changes save automatically.</li>
<li>Try the toolbar: headings, <strong>bold</strong>, <em>italic</em>, <u>underline</u> and lists.</li>
<li>Share this document with another account from the <strong>Share</strong> button.</li>
<li>Import a .txt, .md or .docx file from the dashboard.</li>
</ul>
<h2>Demo accounts</h2>
<ol>
<li>alice / password123 — owner of this document</li>
<li>bob / password123 — editor on this document</li>
<li>carol / password123 — viewer on this document</li>
</ol>
<p><em>CollabDocs — a lightweight collaborative document editor.</em></p>`;

async function main() {
  await db.init();
  const store = db.getStore();
  const users = {};
  for (const [username, password] of SEED_USERS) {
    let u = await store.getUserByUsername(username);
    if (!u) {
      u = await store.createUser({ username, passwordHash: await bcrypt.hash(password, 10) });
      console.log(`[seed] created user ${username}`);
    }
    users[username] = u;
  }

  const aliceDocs = await store.listDocumentsForUser(users.alice.id);
  if (aliceDocs.length === 0) {
    const doc = await store.createDocument({
      ownerId: users.alice.id,
      title: 'Welcome to CollabDocs',
      content: SAMPLE_CONTENT,
    });
    await store.addShare(doc.id, users.alice.id, 'bob', 'editor');
    await store.addShare(doc.id, users.alice.id, 'carol', 'viewer');
    console.log('[seed] created sample document shared with bob (editor) and carol (viewer)');
  } else {
    console.log('[seed] alice already has documents — sample doc skipped');
  }

  console.log('[seed] done. Sign in with alice / password123 (or bob, carol).');
  process.exit(0);
}

main().catch((e) => {
  console.error('[seed] failed:', e);
  process.exit(1);
});
