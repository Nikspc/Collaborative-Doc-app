const express = require('express');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// Used by the share dialog to find users by username prefix.
router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const users = await db.getStore().searchUsers(q);
    res.json({ users });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
