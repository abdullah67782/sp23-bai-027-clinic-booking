import { useState } from 'react';
import { api } from './api';

const demoAccounts = [
  { label: 'Student', email: 'ali@student.test', password: 'student123' },
  { label: 'Staff', email: 'sara@staff.test', password: 'staff123' },
  { label: 'Admin', email: 'admin@clinic.test', password: 'admin123' },
];

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onLogin(await api('POST', '/auth/login', { email, password }));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="card login-card">
        <div className="login-brand">
          <div className="login-logo">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
            </svg>
          </div>
          <h1>Clinic Appointments</h1>
          <p>Sign in to book or manage appointments</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {error && <div className="error" role="alert">{error}</div>}
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
        </form>

        <div className="demo">
          <p>Demo accounts (click to fill in)</p>
          <div className="demo-list">
            {demoAccounts.map(account => (
              <button
                key={account.label}
                type="button"
                className="btn btn-small"
                onClick={() => { setEmail(account.email); setPassword(account.password); }}
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
