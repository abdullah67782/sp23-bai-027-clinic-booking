// Final exam contract: public, read-only view of the clinic slots.
const express = require('express');
const pool = require('../db');
const { isUuid, getPaging, notFound, slotColumns } = require('../helpers');

const router = express.Router();

router.get('/', async (req, res) => {
  const paging = getPaging(req.query);
  if (!paging) {
    return res.status(422).json({ code: 'VALIDATION_ERROR', message: 'page and limit must be whole numbers (limit up to 100).' });
  }
  const { page, limit, offset } = paging;
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';

  // strpos instead of LIKE, so % and _ in the search text are plain characters
  const where = `s.is_active and s.start_time > now()
    and ($1 = '' or strpos(lower(s.doctor_name || ' ' || s.location), lower($1)) > 0)`;
  const count = await pool.query(`select count(*)::int as total from clinic_slots s where ${where}`, [q]);
  const { rows } = await pool.query(
    `select ${slotColumns} from clinic_slots s where ${where} order by s.start_time, s.id limit $2 offset $3`,
    [q, limit, offset]
  );
  const total = count.rows[0].total;
  res.json({ data: rows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

router.get('/:id', async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res, 'Clinic slot');
  const { rows } = await pool.query(`select ${slotColumns} from clinic_slots s where s.id = $1`, [req.params.id]);
  if (!rows[0]) return notFound(res, 'Clinic slot');
  res.json(rows[0]);
});

module.exports = router;
