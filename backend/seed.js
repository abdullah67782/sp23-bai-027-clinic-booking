const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');

// test accounts only (also listed in README)
const users = [
  { name: 'Ali Khan', email: 'ali@student.test', password: 'student123', role: 'student' },
  { name: 'Ayesha Malik', email: 'ayesha@student.test', password: 'student123', role: 'student' },
  { name: 'Sara Ahmed', email: 'sara@staff.test', password: 'staff123', role: 'staff' },
  { name: 'Student One', email: 'student1@student.test', username: 'student1', password: 'pass1234', role: 'student' },
  { name: 'Staff One', email: 'staff1@staff.test', username: 'staff1', password: 'pass1234', role: 'staff' },
  { name: 'Admin', email: 'admin@clinic.test', password: 'admin123', role: 'admin' },
];

async function seed() {
  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

  let staffId;
  for (const u of users) {
    const hash = await bcrypt.hash(u.password, 10);
    const { rows } = await pool.query(
      `insert into users (name, email, password_hash, role, username) values ($1, $2, $3, $4, $5)
       on conflict (email) do update set name = $1, password_hash = $3, role = $4, username = $5
       returning id`,
      [u.name, u.email, hash, u.role, u.username || null]
    );
    if (u.role === 'staff') staffId = rows[0].id;
  }

  const { rows } = await pool.query('select count(*)::int as n from clinic_slots');
  if (rows[0].n === 0) {
    // four visits a day for the next two weeks
    const slots = [
      ['Dr. Ahmed', 'Medical Centre Room 1', '10:00', '10:15'],
      ['Dr. Ahmed', 'Medical Centre Room 1', '10:15', '10:30'],
      ['Dr. Fatima', 'Medical Centre Room 2', '11:00', '11:20'],
      ['Dr. Bilal', 'Dental Clinic', '14:00', '14:30'],
    ];
    for (let day = 1; day <= 14; day++) {
      const date = new Date(Date.now() + day * 24 * 3600 * 1000).toISOString().slice(0, 10);
      for (const [doctor, location, start, end] of slots) {
        await pool.query(
          `insert into clinic_slots (created_by, doctor_name, location, start_time, end_time)
           values ($1, $2, $3, $4, $5)`,
          [staffId, doctor, location, `${date}T${start}:00+05:00`, `${date}T${end}:00+05:00`]
        );
      }
    }
  }

  console.log('Seed done');
  await pool.end();
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
