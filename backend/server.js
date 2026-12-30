const express = require('express');
const http = require('http');
const path = require('path');
const { setupSocket } = require('./socket');
const pool = require('./db');
const { csrf } = require('./middleware/auth');

const app = express();
const server = http.createServer(app);
setupSocket(server);

app.use(express.json());
app.use('/api/v1', csrf);
app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/clinic-slots', require('./routes/slots'));
app.use('/api/v1/appointments', require('./routes/appointments'));
// final exam contract (Next.js frontend in ../web)
app.use('/api/v1/resources', require('./routes/resources'));
app.use('/api/v1/bookings', require('./routes/bookings'));
app.get('/api/v1/health', async (req, res) => {
  try {
    await pool.query('select 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'error' });
  }
});
app.use('/api/v1', (req, res) => res.status(404).json({ code: 'NOT_FOUND', message: 'No such route.' }));

// built React app (npm run build in frontend/), if it exists
app.use(express.static(path.join(__dirname, '../frontend/dist')));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Body must be valid JSON.' });
  }
  console.error(err);
  res.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong.' });
});

const port = process.env.PORT || 5000;
// on Vercel the exported app is used directly and nothing listens on a port
if (require.main === module) {
  server.listen(port, () => console.log('Server running on port ' + port));
}

module.exports = app;
