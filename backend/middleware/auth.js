const cookie = require('cookie');
const pool = require('../db');

const getUserFromCookie = header => getUserBySid(cookie.parse(header || '').sid);

async function getUserBySid(sid) {
  if (!sid) return null;
  const { rows } = await pool.query(
    `select u.id, u.name, u.email, u.role from sessions s join users u on u.id = s.user_id
     where s.id = $1 and s.expires_at > now()`,
    [sid]
  );
  if (!rows[0]) return null;
  return { ...rows[0], sid };
}

// the final exam frontend sends the session id as "Authorization: Bearer <accessToken>"
function bearerToken(req) {
  const match = /^Bearer ([0-9a-f]{64})$/i.exec(req.get('authorization') || '');
  return match ? match[1] : null;
}

// role is read from the database on every request, never from the cookie
async function requireLogin(req, res, next) {
  const token = bearerToken(req);
  const user = token ? await getUserBySid(token) : await getUserFromCookie(req.headers.cookie);
  if (!user) return res.status(401).json({ code: 'UNAUTHENTICATED', message: 'Please log in.' });
  req.user = user;
  next();
}

function allow(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ code: 'FORBIDDEN', message: 'Your role cannot do this.' });
    }
    next();
  };
}

// CSRF: browsers cannot add a custom header to a cross-site request without CORS,
// and the cookie is SameSite=Strict as well
function csrf(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // without the session cookie there is nothing a cross-site request could abuse
  if (!cookie.parse(req.headers.cookie || '').sid) return next();
  if (req.get('x-requested-with') !== 'fetch') {
    return res.status(403).json({ code: 'CSRF', message: 'Missing X-Requested-With header.' });
  }
  next();
}

module.exports = { getUserFromCookie, requireLogin, allow, csrf };
