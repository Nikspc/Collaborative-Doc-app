const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');

function sign(user) {
  return jwt.sign({ sub: user.id, username: user.username }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

async function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await db.getStore().getUserById(payload.sub);
    if (!user) return res.status(401).json({ error: 'Account not found' });
    req.user = { id: user.id, username: user.username };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { auth, sign };
