const express = require('express');
const pool = require('../db');
const cache = require('../cache');
const { requireLogin, allow } = require('../middleware/auth');
const { appointmentEvent, slotEvent } = require('../socket');
const { isUuid, getPaging, badRequest, notFound, appointmentColumns, appointmentFrom } = require('../helpers');

const router = express.Router();
router.use(requireLogin);

const nextStatus = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

const fail = (status, code, message) => ({ status, body: { code, message } });
const slotTaken = () => fail(409, 'SLOT_TAKEN', 'This clinic slot is already booked.');

// used by POST /appointments and POST /bookings; returns the HTTP status and body
async function bookSlot(studentId, slotId) {
  let appointment;
  const client = await pool.connect();
  try {
    await client.query('begin');
    // lock the slot row so two bookings for the same slot run one after the other
    const { rows } = await client.query(
      'select id, is_active, start_time from clinic_slots where id = $1 for update', [slotId]);
    const slot = rows[0];
    if (!slot) {
      await client.query('rollback');
      return fail(404, 'NOT_FOUND', 'Slot not found.');
    }
    if (!slot.is_active || slot.start_time <= new Date()) {
      await client.query('rollback');
      return fail(400, 'VALIDATION_ERROR', 'This slot is not open for booking.');
    }
    const active = await client.query(
      `select 1 from appointments where slot_id = $1 and status in ('pending', 'confirmed')`, [slotId]);
    if (active.rows.length) {
      await client.query('rollback');
      return slotTaken();
    }
    const inserted = await client.query(
      `insert into appointments (student_id, slot_id) values ($1, $2)
       returning id, slot_id as "slotId", student_id as "studentId", status, created_at as "createdAt", updated_at as "updatedAt"`,
      [studentId, slotId]
    );
    appointment = inserted.rows[0];
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    if (err.code === '23505') return slotTaken(); // partial unique index
    throw err;
  } finally {
    client.release();
  }

  await cache.invalidate(slotId);
  appointmentEvent('appointment:created', appointment);
  slotEvent('slot:taken', { slotId, available: false });
  return { status: 201, body: appointment };
}

router.post('/', allow('student'), async (req, res) => {
  const slotId = (req.body || {}).slotId;
  if (!isUuid(slotId)) return badRequest(res, 'slotId is required.');
  const { status, body } = await bookSlot(req.user.id, slotId);
  res.status(status).json(body);
});

router.get('/', async (req, res) => {
  const paging = getPaging(req.query);
  if (!paging) return badRequest(res, 'page and limit must be whole numbers (limit up to 100).');

  // students only ever see their own appointments
  const where = req.user.role === 'student' ? 'where a.student_id = $1' : '';
  const params = req.user.role === 'student' ? [req.user.id] : [];

  const count = await pool.query(`select count(*)::int as total from appointments a ${where}`, params);
  const { rows } = await pool.query(
    `select ${appointmentColumns} ${appointmentFrom} ${where}
     order by s.start_time desc limit ${paging.limit} offset ${paging.offset}`,
    params
  );
  res.json({ items: rows, page: paging.page, limit: paging.limit, total: count.rows[0].total });
});

router.get('/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Appointment');
  const { rows } = await pool.query(`select ${appointmentColumns} ${appointmentFrom} where a.id = $1`, [req.params.id]);
  const appointment = rows[0];
  // another student's appointment looks the same as a missing one
  if (!appointment || (req.user.role === 'student' && appointment.studentId !== req.user.id)) {
    return notFound(res, 'Appointment');
  }
  res.json(appointment);
});

async function changeStatus(req, res, status) {
  if (!isUuid(req.params.id)) return notFound(res, 'Appointment');

  let appointment, slot;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query(
      `select a.id, a.student_id, a.status, s.id as slot_id, s.is_active, s.start_time, s.end_time
       from appointments a join clinic_slots s on s.id = a.slot_id
       where a.id = $1 for update of a`,
      [req.params.id]
    );
    slot = rows[0];
    if (!slot || (req.user.role === 'student' && slot.student_id !== req.user.id)) {
      await client.query('rollback');
      return notFound(res, 'Appointment');
    }
    if (!nextStatus[slot.status].includes(status)) {
      await client.query('rollback');
      return res.status(422).json({ code: 'INVALID_STATUS_CHANGE', message: `Cannot change ${slot.status} to ${status}.` });
    }
    if (status === 'completed' && slot.end_time > new Date()) {
      await client.query('rollback');
      return res.status(422).json({ code: 'INVALID_STATUS_CHANGE', message: 'The visit has not ended yet.' });
    }
    const updated = await client.query(
      `update appointments set status = $2, updated_at = now() where id = $1
       returning id, slot_id as "slotId", student_id as "studentId", status, created_at as "createdAt", updated_at as "updatedAt"`,
      [req.params.id, status]
    );
    appointment = updated.rows[0];
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }

  await cache.invalidate(appointment.slotId);
  res.json(appointment);
  appointmentEvent('appointment:updated', appointment);
  if (status === 'cancelled' && slot.is_active && slot.start_time > new Date()) {
    slotEvent('slot:available', { slotId: appointment.slotId, available: true });
  }
}

router.patch('/:id/cancel', (req, res) => changeStatus(req, res, 'cancelled'));

router.patch('/:id/status', allow('staff', 'admin'), (req, res) => {
  const status = (req.body || {}).status;
  if (!Object.keys(nextStatus).includes(status)) {
    return badRequest(res, 'status must be pending, confirmed, completed or cancelled.');
  }
  return changeStatus(req, res, status);
});

module.exports = router;
Object.assign(module.exports, { bookSlot, changeStatus, statuses: Object.keys(nextStatus) });
