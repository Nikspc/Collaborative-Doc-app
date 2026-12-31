const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { auth, sign } = require('../middleware/auth');
const { httpError } = require('../utils/httpError');

const router = express.Router();

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,30}$/;

router.post('/register', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || !USERNAME_RE.test(username.trim())) {
      throw httpError(400, 'Username must be 3-30 characters (letters, numbers, _ . -)');
    }
    if (typeof password !== 'string' || password.length < 6) {
      throw httpError(400, 'Password must be at least 6 characters');
    }
    const store = db.getStore();
    const name = username.trim();
    if (await store.getUserByUsername(name)) {
      throw httpError(409, 'Username is already taken');
    }
    const user = await store.createUser({
      username: name,
      passwordHash: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ token: sign(user), user });
  } catch (e) {
    next(e);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    const store = db.getStore();
    const record = await store.getUserByUsername(String(username || '').trim());
    const ok = record && (await bcrypt.compare(String(password || ''), record.passwordHash));
    if (!ok) throw httpError(401, 'Invalid username or password');
    const user = { id: record._id ? record._id.toString() : record.id, username: record.username };
    res.json({ token: sign(user), user });
  } catch (e) {
    next(e);
  }
});

router.get('/me', auth, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
