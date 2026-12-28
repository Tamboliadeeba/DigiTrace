import React from 'react';
import Icon from '../../mule-detection/components/Icon';
import { formatTime } from '../../mule-detection/services/muleDetectionService';

const NA = 'Not available';
const show = (v) => (v === null || v === undefined || v === '' ? <span className="prf-na">{NA}</span> : v);
const match = (q, ...values) => (q && values.some((v) => String(v ?? '').toLowerCase().includes(q)) ? 'hit' : '');
const month = (iso) => {
  const d = new Date(iso);
  return iso && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : null;
};

export function Badge({ value, yes = 'Verified', no = 'Not Verified' }) {
  if (value === undefined || value === null) return <span className="prf-badge unknown">{NA}</span>;
  return <span className={`prf-badge ${value ? 'ok' : 'warn'}`}>{value && <Icon name="check" size={15} />}{value ? yes : no}</span>;
}

const Title = ({ icon, text, action }) => (
  <div className="prf-title"><Icon name={icon} size={30} /><h3>{text}</h3>{action}</div>
);
const EditButton = ({ children, onClick, disabled }) => (
  <button className="mdd-btn prf-end" onClick={onClick} disabled={disabled}><Icon name="pencil" size={18} />{children}</button>
);

export function ProfileOverview({ p, loading, onEdit }) {
  const initials = (p.fullName || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return (
    <section className="mdd-card prf-card" aria-busy={loading}>
      <Title icon="user" text="Profile Overview" action={<EditButton onClick={onEdit} disabled={loading}>Edit Profile</EditButton>} />
      <div className="prf-overview">
        <span className="prf-avatar">
          {p.avatarUrl ? <img src={p.avatarUrl} alt="Profile" /> : initials || <Icon name="user" size={70} />}
        </span>
        <div className="prf-who">
          <h4>{show(p.fullName)}</h4>
          <p>Investigator ID: {show(p.investigatorId)}</p>
          <p>Role: {show(p.designation || (p.role === 'investigator' ? 'Investigator' : p.role))}</p>
        </div>
        <div className="prf-col">
          <div><Icon name="briefcase" size={32} /><span>Department:<br />{show(p.department)}</span></div>
          <div><Icon name="calendar" size={32} /><span>Joined Date:<br />{show(month(p.joinedAt))}</span></div>
        </div>
        <div className="prf-col">
          <div><Icon name="shield" size={40} /><span>Account Status:<br /><Badge value={p.verified} /></span></div>
        </div>
      </div>
    </section>
  );
}

export function PersonalInformation({ p, q, loading, onEdit }) {
  const rows = [['Full Name', p.fullName], ['Official Email Address', p.email], ['Mobile Number', p.mobile],
    ['Department', p.department], ['Designation', p.designation], ['Employee ID', p.employeeId], ['Office Location', p.officeLocation]];
  return (
    <section className="mdd-card prf-card">
      <Title icon="file" text="Personal Information" action={<EditButton onClick={onEdit} disabled={loading}>Edit Information</EditButton>} />
      <dl className="prf-rows">
        {rows.map(([k, v]) => <div key={k} className={match(q, k, v)}><dt>{k}</dt><dd>{show(v)}</dd></div>)}
      </dl>
    </section>
  );
}

export function InvestigatorInformation({ p, q, openCases }) {
  const s = p.stats || {};
  const rows = [['idcard', 'Investigator ID', p.investigatorId], ['folder', 'Assigned Cases', s.assignedCases],
    ['check', 'Completed Cases', s.completedCases], ['search', 'Active Investigations', s.activeInvestigations],
    ['folder', 'Open Cases (portal dashboard)', openCases]];
  return (
    <section className="mdd-card prf-card">
      <Title icon="shield" text="Investigator Information" />
      <dl className="prf-rows icons">
        {rows.map(([icon, k, v]) => <div key={k} className={match(q, k, v)}><Icon name={icon} size={26} /><dt>{k}</dt><dd>{show(v)}</dd></div>)}
        <div className={match(q, 'account verification status')}><Icon name="shield" size={26} />
          <dt>Account Verification Status</dt><dd><Badge value={p.verified} /></dd></div>
      </dl>
    </section>
  );
}

export function AccountSecurity({ p, onPassword, onActivity }) {
  const time = (iso) => (iso ? formatTime(iso) : null);
  return (
    <section className="mdd-card prf-card">
      <Title icon="lock" text="Account Security" />
      <div className="prf-security">
        <dl className="prf-rows icons">
          <div><Icon name="key" /><dt>Password</dt><dd>{p.passwordChangedAt ? `Updated ${formatTime(p.passwordChangedAt)}` : show(null)}</dd></div>
          <div><Icon name="shield" /><dt>Two-Factor Authentication</dt><dd><Badge value={p.twoFactorEnabled} yes="Enabled" no="Disabled" /></dd></div>
        </dl>
        <dl className="prf-rows icons">
          <div><Icon name="clock" />
            <dt>{p.lastLoginAt ? 'Last Login' : 'Current Sign-in'}</dt><dd>{show(time(p.lastLoginAt || p.signedInAt))}</dd></div>
          <div><Icon name="bars" /><dt>Login Activity</dt><dd>View your recent login activity.</dd></div>
        </dl>
        <div className="prf-actions">
          <button className="mdd-btn" onClick={onPassword}><Icon name="lock" size={20} />Change Password</button>
          <button className="mdd-btn" onClick={onActivity}><Icon name="bars" size={20} />View Login Activity</button>
        </div>
      </div>
    </section>
  );
}
