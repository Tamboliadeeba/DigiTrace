import { useState } from 'react';
import { loginInvestigator } from '../auth/authService.js';

// Temporary: replace with your Investigator Login page.
export default function SignIn() {
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    const { id, password } = Object.fromEntries(new FormData(e.target));
    if (!id || !password) return setError('Enter your Investigator ID and password.');
    try { await loginInvestigator(id.trim(), password); window.location.reload(); }
    catch (err) { setError(err.message); }
  }
  return (
    <form className="signin box" onSubmit={submit}>
      <h2>Investigator sign-in</h2>
      <input name="id" aria-label="Investigator ID" placeholder="Investigator ID" autoComplete="username" />
      <input name="password" type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" />
      <p role="alert">{error}</p>
      <button className="btn solid">Sign in</button>
    </form>
  );
}
