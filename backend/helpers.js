const isUuid = s => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

// returns null if page/limit are not positive whole numbers
function getPaging(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return null;
  return { page, limit, offset: (page - 1) * limit };
}

const badRequest = (res, message) => res.status(400).json({ code: 'VALIDATION_ERROR', message });
const notFound = (res, what) => res.status(404).json({ code: 'NOT_FOUND', message: `${what} not found.` });

const slotColumns = `s.id, s.doctor_name as "doctorName", s.location, s.start_time as "startTime",
  s.end_time as "endTime", s.is_active as "isActive",
  (s.is_active and s.start_time > now() and not exists (
    select 1 from appointments a2 where a2.slot_id = s.id and a2.status in ('pending', 'confirmed')
  )) as available`;

const appointmentColumns = `a.id, a.slot_id as "slotId", a.student_id as "studentId", a.status,
  a.created_at as "createdAt", a.updated_at as "updatedAt", u.name as "studentName",
  s.doctor_name as "doctorName", s.location, s.start_time as "startTime", s.end_time as "endTime"`;

const appointmentFrom = `from appointments a join users u on u.id = a.student_id join clinic_slots s on s.id = a.slot_id`;

module.exports = { isUuid, getPaging, badRequest, notFound, slotColumns, appointmentColumns, appointmentFrom };
