import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../mule-detection/mule-detection.css';
import './investigator-profile.css';
import { ROUTES } from '../mule-detection/config';
import { getSession, clearSession } from '../mule-detection/services/session';
import { onAuthFailure } from '../mule-detection/services/apiClient';
import { useNotifications } from '../mule-detection/hooks/useNotifications';
import DigiTraceSidebar from '../mule-detection/components/shell/DigiTraceSidebar';
import Header from '../mule-detection/components/MuleDetectionHeader';
import Icon from '../mule-detection/components/Icon';
import { HeroArt } from '../mule-detection/components/MuleDetectionHero';
import { ProfileOverview, PersonalInformation, InvestigatorInformation, AccountSecurity } from './components/ProfileSections';
import EditProfileModal from './components/EditProfileModal';
import ChangePasswordModal from './components/ChangePasswordModal';
import LoginActivityModal from './components/LoginActivityModal';
import { can, getDashboard, getProfile, sessionProfile } from './services/profileService';

const go = (path) => window.location.assign(path);

export default function InvestigatorProfilePage({ onNavigate = go, showSidebar = true, showHeader = true }) {
  const session = useMemo(getSession, []);
  const [server, setServer] = useState(null);
  const [loading, setLoading] = useState(can('profile'));
  const [error, setError] = useState('');
  const [openCases, setOpenCases] = useState(null);
  const [modal, setModal] = useState(null);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const timer = useRef(null);
  const notify = useCallback((type, text) => {
    clearTimeout(timer.current);
    setToast({ type, text });
    timer.current = setTimeout(() => setToast(null), 6000);
  }, []);
  const logout = () => { clearSession(); onNavigate(ROUTES.login); };
  useEffect(() => { onAuthFailure(logout); return () => onAuthFailure(() => {}); }, [onNavigate]);
  const notifications = useNotifications();

  const load = useCallback(async () => {
    if (!can('profile')) return true;
    setLoading(true); setError('');
    try { setServer(await getProfile()); return true; }
    catch (e) { setError(e.message); return false; }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    getDashboard().then((d) => setOpenCases(d.openCases ?? null)).catch(() => setOpenCases(null));
  }, [load]);

  const profile = { ...sessionProfile(), ...server };
  const name = session.name && server?.fullName ? server.fullName : session.name;
  const saved = async () => {
    setModal(null);
    if (await load()) notify('success', 'Profile updated.');
    else notify('error', 'Saved, but the profile could not be reloaded.');
  };
  const toggleSidebar = () => (window.matchMedia('(max-width: 900px)').matches ? setDrawer((d) => !d) : setCollapsed((c) => !c));
  const q = search.trim().toLowerCase();

  return (
    <div className={`mdd prf ${showSidebar ? 'with-sidebar' : ''} ${collapsed ? 'collapsed' : ''} ${drawer ? 'drawer' : ''}`}>
      {showSidebar && <DigiTraceSidebar active="profile" routes={ROUTES} unread={notifications.unread} onNavigate={onNavigate} onLogout={logout} />}
      {drawer && <div className="mdd-scrim" onClick={() => setDrawer(false)} />}
      <div className="mdd-main">
        {showHeader && (
          <Header title="Investigator Profile" session={{ ...session, name }} notifications={notifications} search={search} onSearch={setSearch}
            onToggleSidebar={toggleSidebar} onNavigate={onNavigate} onLogout={logout} routes={ROUTES} notify={notify} />
        )}
        <main>
          <nav className="mdd-crumbs" aria-label="Breadcrumb">
            <button className="mdd-text-btn" onClick={() => onNavigate(ROUTES.home)}><Icon name="home" size={22} /> Home</button>
            <Icon name="right" size={14} className="sep" /><span>Investigator Profile</span>
          </nav>
          <section className="mdd-hero">
            <div className="mdd-hero-icon"><Icon name="bell" size={60} /></div>
            <div className="mdd-hero-text">
              <h1>Investigator <em>Profile</em></h1>
              <p>View and manage your professional investigator account.</p>
            </div>
            <HeroArt />
          </section>
          {!can('profile') && <p className="prf-banner">Only your sign-in details are shown. The server does not provide a profile service yet.</p>}
          {loading && <p className="prf-banner"><span className="mdd-spin" /> Loading profile…</p>}
          {error && <p className="prf-banner" role="alert">{error} <button className="mdd-text-btn" onClick={load}>Retry</button></p>}
          <ProfileOverview p={profile} loading={loading} onEdit={() => setModal('edit')} />
          <div className="prf-split">
            <PersonalInformation p={profile} q={q} loading={loading} onEdit={() => setModal('edit')} />
            <InvestigatorInformation p={profile} q={q} openCases={openCases} />
          </div>
          <AccountSecurity p={profile} onPassword={() => setModal('password')} onActivity={() => setModal('activity')} />
        </main>
      </div>
      {modal === 'edit' && <EditProfileModal profile={profile} onClose={() => setModal(null)} onSaved={saved} />}
      {modal === 'password' && <ChangePasswordModal onClose={() => setModal(null)}
        onDone={() => { setModal(null); notify('success', 'Password changed.'); }} />}
      {modal === 'activity' && <LoginActivityModal onClose={() => setModal(null)} />}
      {toast && <div className={`mdd-toast ${toast.type}`} role="status">{toast.text}</div>}
    </div>
  );
}
