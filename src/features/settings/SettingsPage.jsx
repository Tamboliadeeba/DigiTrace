import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, House, RotateCcw, Save, Settings } from 'lucide-react';
import TransactionAnalysisHeader from '../transaction-analysis/components/TransactionAnalysisHeader';
import { HeroArt } from '../transaction-analysis/components/TransactionAnalysisHero';
import { NotificationsProvider } from '../transaction-analysis/hooks/useNotifications';
import { ROUTES, session } from '../transaction-analysis/config';
import { DEFAULT_PREFS, getPrefs, savePrefs } from '../shared/preferences';
import '../transaction-analysis/styles.css';
import './styles.css';
import AccountPreferences from './components/AccountPreferences';
import SecurityPanel from './components/SecurityPanel';
import NotificationSettings from './components/NotificationSettings';
import DashboardCustomization from './components/DashboardCustomization';
import PrivacyPanel from './components/PrivacyPanel';
import { Modal } from './components/ui';
import { settingsService } from './services/settingsService';
import { SERVER } from './config';

const DASHBOARD_KEYS = ['defaultView', 'analyticsDisplay', 'rowsPerPage', 'dateRange'];
const ACCOUNT_PREF_KEYS = ['timeZone', 'dateFormat', 'language'];
const pick = (obj, keys) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));

const validateAccount = (a) => [
  !a.displayName.trim() && 'Display name is required.',
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email) && 'Enter a valid official email.',
].filter(Boolean);

export default function SettingsPage({ onToggleSidebar }) {
  const user = session.getUser();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [prefs, setPrefs] = useState(getPrefs);
  const [account, setAccount] = useState({ displayName: user.name || '', email: '' });
  const [accountLoaded, setAccountLoaded] = useState(false);
  const [errors, setErrors] = useState([]);
  const [alertPrefs, setNotifyPrefs] = useState(null);
  const [security, setSecurity] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [modal, setModal] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  const notify = useCallback((text, bad = false) => setMessage({ text, bad }), []);
  const loadSecurity = useCallback(async () => setSecurity(await settingsService.getSecurity()), []);
  const loadSessions = useCallback(async () => {
    try { setSessions((await settingsService.sessions()).sessions); } catch { setSessions(null); }
  }, []);

  // Loads whatever the server supports. Also used to refresh after saving.
  const load = useCallback(async () => {
    const jobs = [];
    const merge = (data, keys) => setPrefs((p) => savePrefs({ ...p, ...pick(data, keys) }));
    if (SERVER.account) {
      jobs.push(settingsService.getAccount().then((a) => {
        setAccount({ displayName: a.displayName || '', email: a.email || '' });
        setAccountLoaded(true);
        merge(a, ACCOUNT_PREF_KEYS);
      }));
    }
    if (SERVER.dashboard) jobs.push(settingsService.getDashboard().then((d) => merge(d, DASHBOARD_KEYS)));
    if (SERVER.notifications) jobs.push(settingsService.getNotifications().then(setNotifyPrefs));
    if (SERVER.security) jobs.push(loadSecurity());
    if (SERVER.sessions) jobs.push(loadSessions());
    const failed = (await Promise.allSettled(jobs)).filter((r) => r.status === 'rejected');
    if (failed.length) notify(`Some settings could not be loaded: ${failed[0].reason.message}`, true);
    return failed.length === 0;
  }, [loadSecurity, loadSessions, notify]);

  useEffect(() => { load(); }, [load]);

  const onPref = (patch) => { setPrefs((p) => ({ ...p, ...patch })); setMessage(null); };

  // Saves the chosen sections and reports exactly what succeeded and what did not.
  const save = async (sections) => {
    setMessage(null);
    const wantsAccount = sections.includes('account') && SERVER.account;
    if (wantsAccount) {
      const problems = accountLoaded ? validateAccount(account) : ['Your account details have not loaded, so they cannot be saved.'];
      setErrors(problems);
      if (problems.length) { notify('Nothing was saved. Please correct the errors.', true); return; }
    }
    setBusy(true);
    const jobs = [];
    const keys = [
      ...(sections.includes('account') ? ACCOUNT_PREF_KEYS : []),
      ...(sections.includes('dashboard') ? DASHBOARD_KEYS : []),
    ];
    if (wantsAccount) jobs.push(['Account', () => settingsService.saveAccount({ ...account, ...pick(prefs, ACCOUNT_PREF_KEYS) })]);
    if (sections.includes('dashboard') && SERVER.dashboard) jobs.push(['Dashboard', () => settingsService.saveDashboard(pick(prefs, DASHBOARD_KEYS))]);
    if (sections.includes('notifications') && SERVER.notifications && alertPrefs) {
      jobs.push(['Notifications', () => settingsService.saveNotifications(alertPrefs.preferences)]);
    }
    const results = await Promise.allSettled(jobs.map(([, run]) => run()));
    const failed = jobs.map(([name], i) => results[i].status === 'rejected' && `${name}: ${results[i].reason.message}`).filter(Boolean);

    let local = '';
    try {
      // Sections that the server rejected are not stored locally either.
      const rejected = failed.map((f) => f.split(':')[0]);
      const ok = keys.filter((k) => !rejected.includes(ACCOUNT_PREF_KEYS.includes(k) ? 'Account' : 'Dashboard'));
      savePrefs({ ...getPrefs(), ...pick(prefs, ok) });
    } catch {
      local = 'This browser blocked local storage, so display preferences were not saved.';
    }
    if (failed.length || local) {
      notify([local, ...failed].filter(Boolean).join(' '), true);
    } else if (await (jobs.length ? load() : Promise.resolve(true))) {
      const all = SERVER.account && SERVER.dashboard && SERVER.notifications;
      notify(jobs.length && all ? 'Settings saved.' : `Preferences saved${jobs.length ? '' : ' on this device'}.`);
    }
    setBusy(false);
  };

  const reset = async () => {
    setConfirmReset(false);
    setBusy(true);
    try {
      if (SERVER.reset) await settingsService.reset();
      setPrefs(savePrefs(DEFAULT_PREFS));
      if (!SERVER.reset || await load()) notify(SERVER.reset ? 'Preferences reset.' : 'Preferences on this device reset to defaults.');
    } catch (e) {
      notify(`Reset failed: ${e.message}`, true);
    }
    setBusy(false);
  };

  return (
    <NotificationsProvider>
      <div className="dt-page">
        <TransactionAnalysisHeader title="Settings" query={query} onSearch={setQuery} onToggleSidebar={onToggleSidebar}
          onSubmitSearch={(q) => navigate(ROUTES.transactions, { state: { query: q } })} />
        <main className="dt-main st-main">
          <nav className="dt-breadcrumb" aria-label="Breadcrumb">
            <Link to={ROUTES.dashboard}><House size={18} /> Dashboard</Link>
            <ChevronRight size={16} className="dt-cyan" /><span>Settings</span>
          </nav>
          <section className="dt-card dt-hero">
            <div className="dt-hero-icon" aria-hidden="true"><Settings size={60} strokeWidth={1.7} /></div>
            <div className="dt-hero-text">
              <h1>Sett<span>ings</span></h1>
              <p>Manage your investigator account preferences and security configurations.</p>
            </div>
            <HeroArt />
          </section>
          {message && <p className={`st-toast ${message.bad ? 'bad' : ''}`} role={message.bad ? 'alert' : 'status'}>{message.text}</p>}
          <div className="st-grid">
            <AccountPreferences account={account} onAccount={(p) => setAccount((a) => ({ ...a, ...p }))} prefs={prefs}
              onPref={onPref} errors={errors} busy={busy} onSave={() => save(['account'])} />
            <SecurityPanel security={security} reload={loadSecurity} sessions={sessions} reloadSessions={loadSessions}
              modal={modal} setModal={setModal} notify={notify} />
            <NotificationSettings data={alertPrefs}
              onChange={(k, v) => setNotifyPrefs((n) => ({ ...n, preferences: { ...n.preferences, [k]: v } }))} />
            <DashboardCustomization prefs={prefs} onPref={onPref} />
            <PrivacyPanel name={account.displayName} investigatorId={user.investigatorId} onSessions={() => setModal('sessions')} />
            <div className="st-actions">
              <button className="dt-btn" disabled={busy} onClick={() => save(['account', 'dashboard', 'notifications'])}><Save size={20} /> Save All Changes</button>
              <button className="dt-btn ghost" disabled={busy} onClick={() => setConfirmReset(true)}><RotateCcw size={20} /> Reset Preferences</button>
            </div>
          </div>
          <footer className="st-footer" aria-hidden="true" />
        </main>
        {confirmReset && (
          <Modal title="Reset preferences?" onClose={() => setConfirmReset(false)}>
            <p>Display and dashboard preferences return to their defaults. Your password, identity, sessions and login history are not touched.</p>
            <footer>
              <button className="dt-btn ghost" onClick={() => setConfirmReset(false)}>Cancel</button>
              <button className="dt-btn" onClick={reset}>Reset</button>
            </footer>
          </Modal>
        )}
      </div>
    </NotificationsProvider>
  );
}
