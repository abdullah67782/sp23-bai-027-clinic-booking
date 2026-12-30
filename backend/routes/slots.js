const express = require('express');
const pool = require('../db');
const cache = require('../cache');
const { requireLogin, allow } = require('../middleware/auth');
const { slotEvent } = require('../socket');
const { isUuid, getPaging, badRequest, notFound, slotColumns, appointmentColumns, appointmentFrom } = require('../helpers');

const router = express.Router();
router.use(requireLogin);

const isTime = s => typeof s === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(s) && !isNaN(new Date(s));
const isText = s => typeof s === 'string' && s.trim().length > 0 && s.length <= 200;

function slotError(body, partial) {
  const { doctorName, location, startTime, endTime } = body;
  if ((!partial || doctorName !== undefined) && !isText(doctorName)) return 'doctorName is required.';
  if ((!partial || location !== undefined) && !isText(location)) return 'location is required.';
  if ((!partial || startTime !== undefined) && !isTime(startTime)) return 'startTime must be ISO 8601 with a timezone.';
  if ((!partial || endTime !== undefined) && !isTime(endTime)) return 'endTime must be ISO 8601 with a timezone.';
  return null;
}

async function hasActiveAppointment(client, slotId) {
  const { rows } = await client.query(
    `select 1 from appointments where slot_id = $1 and status in ('pending', 'confirmed')`, [slotId]);
  return rows.length > 0;
}

router.get('/', async (req, res) => {
  const paging = getPaging(req.query);
  if (!paging) return badRequest(res, 'page and limit must be whole numbers (limit up to 100).');
  const { page, limit, offset } = paging;

  const date = req.query.date || 'all';
  const available = req.query.available || 'all';
  if (date !== 'all' && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return badRequest(res, 'date must be YYYY-MM-DD.');
  if (!['true', 'false', 'all'].includes(available)) return badRequest(res, 'available must be true or false.');

  const key = `slots:${date}:${available}:${page}:${limit}`;
  const { data, hit } = await cache.getOrLoad(key, async () => {
    const where = ['s.is_active'];
    const params = [];
    if (date !== 'all') {
      params.push(date);
      where.push(`(s.start_time at time zone 'Asia/Karachi')::date = $${params.length}`);
    }
    let sql = `select * from (select ${slotColumns} from clinic_slots s where ${where.join(' and ')}) x`;
    if (available !== 'all') sql += ` where available = ${available === 'true'}`;

    const count = await pool.query(`select count(*)::int as total from (${sql}) c`, params);
    const { rows } = await pool.query(`${sql} order by "startTime" limit ${limit} offset ${offset}`, params);
    return { items: rows, page, limit, total: count.rows[0].total };
  }, d => d.items);

  res.set('X-Cache', hit ? 'HIT' : 'MISS').json(data);
});

router.get('/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Slot');
  const { data, hit } = await cache.getOrLoad('slot:' + req.params.id, async () => {
    const { rows } = await pool.query(`select ${slotColumns} from clinic_slots s where s.id = $1`, [req.params.id]);
    return rows[0] || null;
  }, slot => [slot]);
  if (!data) return notFound(res, 'Slot');
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json(data);
});

router.post('/', allow('staff', 'admin'), async (req, res) => {
  const body = req.body || {};
  const error = slotError(body, false);
  if (error) return badRequest(res, error);
  if (new Date(body.endTime) <= new Date(body.startTime)) return badRequest(res, 'endTime must be after startTime.');

  const { rows } = await pool.query(
    `insert into clinic_slots (created_by, doctor_name, location, start_time, end_time)
     values ($1, $2, $3, $4, $5) returning id`,
    [req.user.id, body.doctorName.trim(), body.location.trim(), body.startTime, body.endTime]
  );
  const slot = (await pool.query(`select ${slotColumns} from clinic_slots s where s.id = $1`, [rows[0].id])).rows[0];

  await cache.invalidate(slot.id);
  res.status(201).json(slot);
  slotEvent('slot:changed', { slotId: slot.id, action: 'created' });
});

router.patch('/:id', allow('staff', 'admin'), async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Slot');
  const body = req.body || {};
  const error = slotError(body, true);
  if (error) return badRequest(res, error);
  const fields = { doctorName: 'doctor_name', location: 'location', startTime: 'start_time', endTime: 'end_time' };
  const changed = Object.keys(fields).filter(f => body[f] !== undefined);
  if (!changed.length) return badRequest(res, 'Nothing to update.');

  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query('select * from clinic_slots where id = $1 for update', [req.params.id]);
    const slot = rows[0];
    if (!slot) {
      await client.query('rollback');
      return notFound(res, 'Slot');
    }
    if (await hasActiveAppointment(client, slot.id)) {
      await client.query('rollback');
      return res.status(422).json({ code: 'SLOT_HAS_ACTIVE_APPOINTMENT', message: 'Cancel the active appointment before changing this slot.' });
    }
    const start = new Date(body.startTime || slot.start_time);
    const end = new Date(body.endTime || slot.end_time);
    if (end <= start) {
      await client.query('rollback');
      return badRequest(res, 'endTime must be after startTime.');
    }

    const sets = changed.map((f, i) => `${fields[f]} = $${i + 2}`);
    const values = changed.map(f => body[f].trim());
    await client.query(`update clinic_slots set ${sets.join(', ')} where id = $1`, [slot.id, ...values]);
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }

  const { rows } = await pool.query(`select ${slotColumns} from clinic_slots s where s.id = $1`, [req.params.id]);
  await cache.invalidate(req.params.id);
  res.json(rows[0]);
  slotEvent('slot:changed', { slotId: req.params.id, action: 'updated' });
});

router.delete('/:id', allow('staff', 'admin'), async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Slot');
  let action;
  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows } = await client.query('select id from clinic_slots where id = $1 for update', [req.params.id]);
    if (!rows[0]) {
      await client.query('rollback');
      return notFound(res, 'Slot');
    }
    if (await hasActiveAppointment(client, req.params.id)) {
      await client.query('rollback');
      return res.status(422).json({ code: 'SLOT_HAS_ACTIVE_APPOINTMENT', message: 'Cancel the active appointment before removing this slot.' });
    }
    // slots with appointment history are archived so the history stays
    const past = await client.query('select 1 from appointments where slot_id = $1 limit 1', [req.params.id]);
    if (past.rows.length) {
      await client.query('update clinic_slots set is_active = false where id = $1', [req.params.id]);
      action = 'archived';
    } else {
      await client.query('delete from clinic_slots where id = $1', [req.params.id]);
      action = 'deleted';
    }
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }

  await cache.invalidate(req.params.id);
  res.status(204).end();
  slotEvent('slot:changed', { slotId: req.params.id, action });
});

router.get('/:id/appointments', allow('staff', 'admin'), async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Slot');
  const paging = getPaging(req.query);
  if (!paging) return badRequest(res, 'page and limit must be whole numbers (limit up to 100).');

  const slot = await pool.query('select id from clinic_slots where id = $1', [req.params.id]);
  if (!slot.rows[0]) return notFound(res, 'Slot');

  const count = await pool.query('select count(*)::int as total from appointments where slot_id = $1', [req.params.id]);
  const { rows } = await pool.query(
    `select ${appointmentColumns} ${appointmentFrom} where a.slot_id = $1
     order by a.created_at desc limit $2 offset $3`,
    [req.params.id, paging.limit, paging.offset]
  );
  res.json({ items: rows, page: paging.page, limit: paging.limit, total: count.rows[0].total });
});

module.exports = router;
