import { useEffect, useState } from 'react';
import { api, showDate, showClock } from './api';
import { useFlash } from './useFlash';
import Badge from './Badge.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';

const emptyForm = { doctorName: '', location: '', start: '', end: '' };

export default function Slots({ user, refresh, notify }) {
  const [slots, setSlots] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [date, setDate] = useState('');
  const [onlyFree, setOnlyFree] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [toRemove, setToRemove] = useState(null);
  const { flashIds, check, reset } = useFlash();
  const isStaff = user.role === 'staff' || user.role === 'admin';

  async function load() {
    const params = new URLSearchParams({ limit: 50 });
    if (date) params.set('date', date);
    if (onlyFree) params.set('available', 'true');
    try {
      const data = await api('GET', '/clinic-slots?' + params);
      check(data.items);
      setSlots(data.items);
      setTotal(data.total);
    } catch (err) {
      notify(err.message);
    }
    setLoading(false);
  }

  useEffect(() => { reset(); }, [date, onlyFree]);
  useEffect(() => { load(); }, [refresh, date, onlyFree]);

  async function handleBook(slot) {
    try {
      await api('POST', '/appointments', { slotId: slot.id });
      notify('Appointment booked with ' + slot.doctorName + '.', 'success');
    } catch (err) {
      if (err.status === 409) {
        notify('Sorry, that slot was just taken by someone else. Please pick another one.');
      } else {
        notify(err.message);
      }
    }
    load();
  }

  async function handleRemove() {
    const slot = toRemove;
    setToRemove(null);
    try {
      await api('DELETE', '/clinic-slots/' + slot.id);
      notify('Slot removed.', 'success');
    } catch (err) {
      notify(err.message);
    }
    load();
  }

  async function handleCreate(e) {
    e.preventDefault();
    try {
      // datetime-local has no timezone; the form is in Pakistan time (UTC+5)
      await api('POST', '/clinic-slots', {
        doctorName: form.doctorName,
        location: form.location,
        startTime: form.start + ':00+05:00',
        endTime: form.end + ':00+05:00',
      });
      setForm(emptyForm);
      notify('Slot added.', 'success');
      load();
    } catch (err) {
      notify(err.message);
    }
  }

  return (
    <>
      <div className="page-head">
        <h2>{isStaff ? 'Manage clinic slots' : 'Book a slot'}</h2>
        <p>{isStaff ? 'Publish new slots and remove ones that are no longer needed.' : 'Pick an available slot and book it with one click.'}</p>
      </div>

      {isStaff && (
        <section className="card card-body" aria-labelledby="add-slot">
          <h3 className="card-title" id="add-slot">Add a slot</h3>
          <form className="slot-form" onSubmit={handleCreate}>
            <div className="field">
              <label htmlFor="doctor">Doctor</label>
              <input id="doctor" value={form.doctorName} onChange={e => setForm({ ...form, doctorName: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="location">Location</label>
              <input id="location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="start">Starts</label>
              <input id="start" type="datetime-local" value={form.start} onChange={e => setForm({ ...form, start: e.target.value })} required />
            </div>
            <div className="field">
              <label htmlFor="end">Ends</label>
              <input id="end" type="datetime-local" value={form.end} onChange={e => setForm({ ...form, end: e.target.value })} required />
            </div>
            <button className="btn btn-primary">Add slot</button>
          </form>
          <p className="hint">Times are in Pakistan time (PKT).</p>
        </section>
      )}

      <section className="card" aria-label="Clinic slots">
        <div className="toolbar">
          <div className="field">
            <label htmlFor="date">Date</label>
            <input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={onlyFree} onChange={e => setOnlyFree(e.target.checked)} /> Available only
          </label>
          {date && <button className="btn btn-small" onClick={() => setDate('')}>Clear date</button>}
          <span className="count">{total} slot{total === 1 ? '' : 's'}</span>
        </div>

        {loading ? (
          <div className="loading"><div className="spinner" /> Loading slots...</div>
        ) : !slots.length ? (
          <div className="empty">
            <strong>No slots found</strong>
            Try another date or turn off the filter.
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Doctor</th><th>Location</th><th>Date</th><th>Time</th><th>Status</th><th className="right">Action</th></tr>
              </thead>
              <tbody>
                {slots.map(slot => (
                  <tr key={slot.id} className={flashIds.includes(slot.id) ? 'flash' : ''}>
                    <td data-label="Doctor" className="cell-main">{slot.doctorName}</td>
                    <td data-label="Location">{slot.location}</td>
                    <td data-label="Date">{showDate(slot.startTime)}</td>
                    <td data-label="Time">{showClock(slot.startTime)} – {showClock(slot.endTime)}</td>
                    <td data-label="Status">
                      {slot.available
                        ? <Badge status="available">Available</Badge>
                        : new Date(slot.startTime) <= new Date()
                          ? <Badge status="closed">Closed</Badge>
                          : <Badge status="taken">Taken</Badge>}
                    </td>
                    <td className="actions-cell">
                      <div className="actions">
                        {user.role === 'student' && slot.available && (
                          <button className="btn btn-primary btn-small" onClick={() => handleBook(slot)}>Book</button>
                        )}
                        {isStaff && (
                          <button className="btn btn-danger btn-small" onClick={() => setToRemove(slot)}>Remove</button>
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

      {toRemove && (
        <ConfirmDialog
          title="Remove this slot?"
          text={`${toRemove.doctorName}, ${showDate(toRemove.startTime)} at ${showClock(toRemove.startTime)}. This cannot be undone.`}
          confirmLabel="Remove slot"
          onConfirm={handleRemove}
          onCancel={() => setToRemove(null)}
        />
      )}
    </>
  );
}
