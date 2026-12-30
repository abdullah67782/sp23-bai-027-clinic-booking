import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api } from './api';
import Login from './Login.jsx';
import Slots from './Slots.jsx';
import Appointments from './Appointments.jsx';
import Toasts from './Toasts.jsx';

export default function App() {
  const [user, setUser] = useState(undefined);
  const [page, setPage] = useState('slots');
  const [toasts, setToasts] = useState([]);
  const [refresh, setRefresh] = useState(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    api('GET', '/auth/me').then(setUser).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (!user) return;
    const socket = io();
    const reload = () => setRefresh(r => r + 1);
    // reload on (re)connect too, in case events were missed while offline
    socket.on('connect', () => { setLive(true); reload(); });
    socket.on('disconnect', () => setLive(false));
    ['slot:taken', 'slot:available', 'slot:changed', 'appointment:created', 'appointment:updated'].forEach(name =>
      socket.on(name, reload)
    );
    return () => socket.disconnect();
  }, [user]);

  function notify(text, type = 'error') {
    const id = Date.now() + Math.random();
    setToasts(list => [...list, { id, text, type }]);
    setTimeout(() => closeToast(id), 5000);
  }

  function closeToast(id) {
    setToasts(list => list.filter(toast => toast.id !== id));
  }

  async function logout() {
    await api('POST', '/auth/logout').catch(() => {});
    setUser(null);
    setLive(false);
    setPage('slots');
    setToasts([]);
  }

  if (user === undefined) {
    return <div className="full-loading"><div className="spinner" /></div>;
  }

  if (!user) return <Login onLogin={setUser} />;

  const isStaff = user.role === 'staff' || user.role === 'admin';

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
            </svg>
            Clinic Appointments
          </div>
          <nav className="nav-tabs" aria-label="Main">
            <button className={'nav-tab' + (page === 'slots' ? ' active' : '')} onClick={() => setPage('slots')}>
              {isStaff ? 'Manage slots' : 'Book a slot'}
            </button>
            <button className={'nav-tab' + (page === 'appointments' ? ' active' : '')} onClick={() => setPage('appointments')}>
              {isStaff ? 'All appointments' : 'My appointments'}
            </button>
          </nav>
          <div className="nav-user">
            <span className={'live' + (live ? ' on' : '')} title={live ? 'Receiving live updates' : 'Not connected'}>
              <span className="live-dot" /> {live ? 'Live' : 'Offline'}
            </span>
            <span className="user-name">{user.name}</span>
            <span className="badge badge-role">{user.role}</span>
            <button className="btn btn-small" onClick={logout}>Log out</button>
          </div>
        </div>
      </header>

      <main className="page">
        {page === 'slots'
          ? <Slots user={user} refresh={refresh} notify={notify} />
          : <Appointments user={user} refresh={refresh} notify={notify} />}
      </main>

      <Toasts toasts={toasts} onClose={closeToast} />
    </>
  );
}
