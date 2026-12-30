// Final exam contract: appointments under the generic name "bookings".
const express = require('express');
const pool = require('../db');
const { requireLogin, allow } = require('../middleware/auth');
const { isUuid, appointmentColumns, appointmentFrom } = require('../helpers');
const { bookSlot, changeStatus, statuses } = require('./appointments');

const router = express.Router();
router.use(requireLogin);

const invalid = (res, message) => res.status(422).json({ code: 'VALIDATION_ERROR', message });

router.post('/', allow('student'), async (req, res) => {
  const { resourceId } = req.body || {};
  if (!isUuid(resourceId)) return invalid(res, 'resourceId must be the id of a clinic slot.');
  const { status, body } = await bookSlot(req.user.id, resourceId);
  res.status(status === 400 ? 422 : status).json(body);
});

const listBookings = async (where, params) => (await pool.query(
  `select ${appointmentColumns} ${appointmentFrom} ${where} order by a.created_at desc limit 100`, params)).rows;

router.get('/mine', allow('student'), async (req, res) => {
  res.json({ data: await listBookings('where a.student_id = $1', [req.user.id]) });
});

// not in the exam table; the staff page needs a list to work from
router.get('/', allow('staff', 'admin'), async (req, res) => {
  res.json({ data: await listBookings('', []) });
});

router.patch('/:id/status', allow('staff', 'admin'), (req, res) => {
  const { status } = req.body || {};
  if (!statuses.includes(status)) return invalid(res, `status must be one of: ${statuses.join(', ')}.`);
  return changeStatus(req, res, status);
});

module.exports = router;
