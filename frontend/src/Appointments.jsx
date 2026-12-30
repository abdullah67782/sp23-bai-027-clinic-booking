import { useEffect, useState } from 'react';
import { api, showDate, showClock } from './api';
import { useFlash } from './useFlash';
import Badge from './Badge.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

export default function Appointments({ user, refresh, notify }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toCancel, setToCancel] = useState(null);
  const { flashIds, check } = useFlash();
  const isStaff = user.role === 'staff' || user.role === 'admin';

  async function load() {
    try {
      const data = await api('GET', '/appointments?limit=50');
      check(data.items);
      setItems(data.items);
    } catch (err) {
      notify(err.message);
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, [refresh]);

  async function changeStatus(a, status) {
    try {
      await api('PATCH', `/appointments/${a.id}/status`, { status });
      notify('Appointment ' + status + '.', 'success');
    } catch (err) {
      notify(err.message);
    }
    load();
  }

  async function handleCancel() {
    const a = toCancel;
    setToCancel(null);
    try {
      await api('PATCH', `/appointments/${a.id}/cancel`);
      notify('Appointment cancelled.', 'success');
    } catch (err) {
      notify(err.message);
    }
    load();
  }

  const active = a => a.status === 'pending' || a.status === 'confirmed';

  return (
    <>
      <div className="page-head">
        <h2>{isStaff ? 'All appointments' : 'My appointments'}</h2>
        <p>{isStaff ? 'Confirm bookings and mark finished visits as completed.' : 'Your booked visits and their current status.'}</p>
      </div>

      <section className="card" aria-label="Appointments">
        {loading ? (
          <div className="loading"><div className="spinner" /> Loading appointments...</div>
        ) : !items.length ? (
          <div className="empty">
            <strong>No appointments yet</strong>
            {isStaff ? 'Bookings will show up here as students make them.' : 'Book a slot and it will appear here.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {isStaff && <th>Student</th>}
                  <th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th className="right">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map(a => (
                  <tr key={a.id} className={flashIds.includes(a.id) ? 'flash' : ''}>
                    {isStaff && <td data-label="Student" className="cell-main">{a.studentName}</td>}
                    <td data-label="Doctor">
                      <div>
                        <div className="cell-main">{a.doctorName}</div>
                        <div className="cell-sub">{a.location}</div>
                      </div>
                    </td>
                    <td data-label="Date">{showDate(a.startTime)}</td>
                    <td data-label="Time">{showClock(a.startTime)} – {showClock(a.endTime)}</td>
                    <td data-label="Status"><Badge status={a.status} /></td>
                    <td className="actions-cell">
                      <div className="actions">
                        {isStaff && a.status === 'pending' && (
                          <button className="btn btn-primary btn-small" onClick={() => changeStatus(a, 'confirmed')}>Confirm</button>
                        )}
                        {isStaff && a.status === 'confirmed' && new Date(a.endTime) <= new Date() && (
                          <button className="btn btn-primary btn-small" onClick={() => changeStatus(a, 'completed')}>Complete</button>
                        )}
                        {active(a) && (
                          <button className="btn btn-danger btn-small" onClick={() => setToCancel(a)}>Cancel</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {toCancel && (
        <ConfirmDialog
          title="Cancel this appointment?"
          text={`${toCancel.doctorName}, ${showDate(toCancel.startTime)} at ${showClock(toCancel.startTime)}. The slot will become available again.`}
          confirmLabel="Cancel appointment"
          onConfirm={handleCancel}
          onCancel={() => setToCancel(null)}
        />
      )}
    </>
  );
}
