// Quick end-to-end check against a running server: npm run check
// Needs the seed users (npm run seed) and the server started (npm start).
const assert = require('assert');
const { io } = require('socket.io-client');
const pool = require('./db');

const BASE = process.env.API_URL || 'http://localhost:' + (process.env.PORT || 5000);
let passed = 0;

async function call(method, url, cookie, body, headers = {}) {
  const res = await fetch(BASE + '/api/v1' + url, {
    method,
    headers: { 'content-type': 'application/json', 'x-requested-with': 'fetch', cookie: cookie || '', ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
}

function check(name, actual, expected) {
  assert.deepStrictEqual(actual, expected, name);
  passed++;
  console.log('ok -', name);
}

async function login(email, password) {
  const res = await fetch(BASE + '/api/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'fetch' },
    body: JSON.stringify({ email, password }),
  });
  assert.strictEqual(res.status, 200, 'login ' + email);
  return res.headers.get('set-cookie').split(';')[0];
}

function connect(cookie) {
  const events = [];
  const socket = io(BASE, { extraHeaders: { cookie }, transports: ['websocket'], forceNew: true });
  socket.onAny((name, data) => events.push({ name, data }));
  return new Promise((resolve, reject) => {
    socket.on('connect', () => resolve({ socket, events }));
    socket.on('connect_error', reject);
  });
}

const wait = ms => new Promise(r => setTimeout(r, ms));
const inHours = h => new Date(Date.now() + h * 3600 * 1000).toISOString();
const got = (client, name, slotId) => client.events.some(e => e.name === name && e.data.slotId === slotId);

async function main() {
  check('no cookie -> 401', (await call('GET', '/clinic-slots')).status, 401);

  const ali = await login('ali@student.test', 'student123');
  const ayesha = await login('ayesha@student.test', 'student123');
  const sara = await login('sara@staff.test', 'staff123');
  const admin = await login('admin@clinic.test', 'admin123');
  check('wrong password -> 401', (await call('POST', '/auth/login', null, { email: 'ali@student.test', password: 'x' })).status, 401);

  check('student reads slots -> 200', (await call('GET', '/clinic-slots', ali)).status, 200);
  const newSlot = { doctorName: 'Dr. Test', location: 'Room 9', startTime: inHours(2), endTime: inHours(2.25) };
  check('student creates slot -> 403', (await call('POST', '/clinic-slots', ali, newSlot)).status, 403);
  check('POST without CSRF header -> 403', (await call('POST', '/clinic-slots', sara, newSlot, { 'x-requested-with': '' })).status, 403);
  check('bad slot body -> 400', (await call('POST', '/clinic-slots', sara, { ...newSlot, endTime: inHours(1) })).status, 400);

  const slotA = await call('POST', '/clinic-slots', sara, newSlot);
  check('staff creates slot -> 201', slotA.status, 201);
  const slotB = await call('POST', '/clinic-slots', admin, { ...newSlot, startTime: inHours(3), endTime: inHours(3.25) });
  check('admin creates slot -> 201', slotB.status, 201);
  const a = slotA.body.id, b = slotB.body.id;

  // cache: second identical read should be a hit when Redis is up
  await call('GET', '/clinic-slots?limit=50', ali);
  const second = await call('GET', '/clinic-slots?limit=50', ali);
  const redisUp = second.headers.get('x-cache') === 'HIT';
  console.log('   (X-Cache on repeated read:', second.headers.get('x-cache') + ')');

  await assert.rejects(connect(''), 'socket without cookie should be rejected');
  passed++;
  console.log('ok - socket without session is rejected');
  const aliWs = await connect(ali);
  const ayeshaWs = await connect(ayesha);
  const saraWs = await connect(sara);

  const booked = await call('POST', '/appointments', ali, { slotId: a });
  check('book slot -> 201 pending', [booked.status, booked.body.status, booked.body.slotId], [201, 'pending', a]);
  const apptId = booked.body.id;
  check('staff cannot book -> 403', (await call('POST', '/appointments', sara, { slotId: b })).status, 403);

  const again = await call('POST', '/appointments', ayesha, { slotId: a });
  check('second booking -> 409 SLOT_TAKEN', [again.status, again.body.code], [409, 'SLOT_TAKEN']);

  if (redisUp) {
    const fresh = await call('GET', '/clinic-slots/' + a, ali);
    check('cache cleared after booking (slot shows taken)', [fresh.headers.get('x-cache'), fresh.body.available], ['MISS', false]);
  }

  await wait(300);
  check('slot:taken reaches everyone', [got(aliWs, 'slot:taken', a), got(ayeshaWs, 'slot:taken', a), got(saraWs, 'slot:taken', a)], [true, true, true]);
  check('appointment:created reaches owner and staff only',
    [got(aliWs, 'appointment:created', a), got(saraWs, 'appointment:created', a), got(ayeshaWs, 'appointment:created', a)],
    [true, true, false]);
  check('failed booking sent no extra slot:taken', aliWs.events.filter(e => e.name === 'slot:taken' && e.data.slotId === a).length, 1);

  const race = await Promise.all([
    call('POST', '/appointments', ali, { slotId: b }),
    call('POST', '/appointments', ayesha, { slotId: b }),
  ]);
  check('two simultaneous bookings -> one 201, one 409', race.map(r => r.status).sort(), [201, 409]);
  const winner = race.find(r => r.status === 201).body;

  check('other student\'s appointment -> 404', (await call('GET', '/appointments/' + apptId, ayesha)).status, 404);
  check('other student cancels it -> 404', (await call('PATCH', `/appointments/${apptId}/cancel`, ayesha)).status, 404);
  check('owner reads it -> 200', (await call('GET', '/appointments/' + apptId, ali)).status, 200);
  const aliList = await call('GET', '/appointments', ali);
  check('student list has only own appointments', aliList.body.items.every(x => x.studentId === booked.body.studentId), true);
  check('staff lists slot appointments -> 200', (await call('GET', `/clinic-slots/${a}/appointments`, sara)).body.total, 1);
  check('student lists slot appointments -> 403', (await call('GET', `/clinic-slots/${a}/appointments`, ali)).status, 403);

  check('pending -> completed -> 422', (await call('PATCH', `/appointments/${apptId}/status`, sara, { status: 'completed' })).status, 422);
  check('unknown status -> 400', (await call('PATCH', `/appointments/${apptId}/status`, sara, { status: 'done' })).status, 400);
  check('student confirms -> 403', (await call('PATCH', `/appointments/${apptId}/status`, ali, { status: 'confirmed' })).status, 403);
  check('staff confirms -> 200', (await call('PATCH', `/appointments/${apptId}/status`, sara, { status: 'confirmed' })).body.status, 'confirmed');
  check('complete before visit ends -> 422', (await call('PATCH', `/appointments/${apptId}/status`, sara, { status: 'completed' })).status, 422);
  check('edit slot with active appointment -> 422', (await call('PATCH', '/clinic-slots/' + a, sara, { location: 'Room 2' })).status, 422);
  check('delete slot with active appointment -> 422', (await call('DELETE', '/clinic-slots/' + a, sara)).status, 422);

  aliWs.events.length = ayeshaWs.events.length = saraWs.events.length = 0;
  check('owner cancels confirmed -> 200', (await call('PATCH', `/appointments/${apptId}/cancel`, ali)).body.status, 'cancelled');
  check('cancel again -> 422', (await call('PATCH', `/appointments/${apptId}/cancel`, ali)).status, 422);
  check('cancelled -> pending -> 422', (await call('PATCH', `/appointments/${apptId}/status`, sara, { status: 'pending' })).status, 422);
  await wait(300);
  check('appointment:updated reaches owner and staff only',
    [got(aliWs, 'appointment:updated', a), got(saraWs, 'appointment:updated', a), got(ayeshaWs, 'appointment:updated', a)],
    [true, true, false]);
  check('slot:available reaches everyone', [got(aliWs, 'slot:available', a), got(ayeshaWs, 'slot:available', a)], [true, true]);

  // move the race winner's slot into the past so it can be completed
  check('admin confirms -> 200', (await call('PATCH', `/appointments/${winner.id}/status`, admin, { status: 'confirmed' })).status, 200);
  await pool.query(`update clinic_slots set start_time = now() - interval '2 hours', end_time = now() - interval '1 hour' where id = $1`, [b]);
  check('complete after visit -> 200', (await call('PATCH', `/appointments/${winner.id}/status`, sara, { status: 'completed' })).body.status, 'completed');
  check('completed -> cancelled -> 422', (await call('PATCH', `/appointments/${winner.id}/status`, sara, { status: 'cancelled' })).status, 422);

  check('edit free slot -> 200', (await call('PATCH', '/clinic-slots/' + a, sara, { location: 'Room 2' })).body.location, 'Room 2');
  check('delete slot with history -> 204', (await call('DELETE', '/clinic-slots/' + a, sara)).status, 204);
  check('slot was archived, not deleted', (await call('GET', '/clinic-slots/' + a, ali)).body.isActive, false);
  const c = (await call('POST', '/clinic-slots', sara, { ...newSlot, startTime: inHours(5), endTime: inHours(5.5) })).body.id;
  check('delete unused slot -> 204', (await call('DELETE', '/clinic-slots/' + c, sara)).status, 204);
  check('unused slot is gone -> 404', (await call('GET', '/clinic-slots/' + c, sara)).status, 404);
  await wait(300);
  check('slot:changed reaches students', got(ayeshaWs, 'slot:changed', c), true);

  check('logout -> 204', (await call('POST', '/auth/logout', ayesha)).status, 204);
  check('old cookie after logout -> 401', (await call('GET', '/clinic-slots', ayesha)).status, 401);

  [aliWs, ayeshaWs, saraWs].forEach(x => x.socket.close());
  await pool.end();
  console.log(`\nAll ${passed} checks passed` + (redisUp ? ' (Redis up)' : ' (Redis not running, cache bypassed)'));
}

main().catch(err => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
