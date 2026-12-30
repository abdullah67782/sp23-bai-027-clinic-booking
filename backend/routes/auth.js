const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { requireLogin } = require('../middleware/auth');
const { kickSession } = require('../socket');

const router = express.Router();
const SESSION_HOURS = 8;

async function createSession(userId) {
  await pool.query('delete from sessions where expires_at < now()');
  const sid = crypto.randomBytes(32).toString('hex');
  await pool.query(
    `insert into sessions (id, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_HOURS} hours')`,
    [sid, userId]
  );
  return sid;
}

// final exam contract: { username, password } returns { accessToken, user }, no cookie
async function tokenLogin(req, res) {
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'Username and password are required.' });
  }
  const { rows } = await pool.query('select * from users where username = lower($1)', [username.trim()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ code: 'INVALID_LOGIN', message: 'Wrong username or password.' });
  }
  const accessToken = await createSession(user.id);
  res.json({ accessToken, user: { id: user.id, username: user.username, name: user.name, role: user.role } });
}

router.post('/login', async (req, res) => {
  const { email, password, username } = req.body || {};
  if (username !== undefined) return tokenLogin(req, res);
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Email and password are required.' });
  }

  const { rows } = await pool.query('select * from users where email = lower($1)', [email.trim()]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ code: 'INVALID_LOGIN', message: 'Wrong email or password.' });
  }

  const sid = await createSession(user.id);
  res.cookie('sid', sid, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_HOURS * 3600 * 1000,
  });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
});

router.post('/logout', requireLogin, async (req, res) => {
  await pool.query('delete from sessions where id = $1', [req.user.sid]);
  await kickSession(req.user.id, req.user.sid);
  res.clearCookie('sid');
  res.status(204).end();
});

router.get('/me', requireLogin, (req, res) => {
  const { id, name, email, role } = req.user;
  res.json({ id, name, email, role });
});

module.exports = router;
