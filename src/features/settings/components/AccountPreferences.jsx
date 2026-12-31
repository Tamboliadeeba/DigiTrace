import { Save, UserRound } from 'lucide-react';
import { Field, Panel, Select } from './ui';
import { OPTIONS } from '../../shared/preferences';
import { SERVER } from '../config';

export default function AccountPreferences({ account, onAccount, prefs, onPref, errors, onSave, busy }) {
  return (
    <Panel Icon={UserRound} title="Account Preferences" className="st-account">
      <Field label="Display Name">
        <input value={account.displayName} disabled={!SERVER.account} maxLength={80}
          onChange={(e) => onAccount({ displayName: e.target.value })} />
      </Field>
      <Field label="Official Email">
        <input type="email" value={account.email} disabled={!SERVER.account}
          placeholder={SERVER.account ? '' : 'Not provided by the server'}
          onChange={(e) => onAccount({ email: e.target.value })} />
      </Field>
      {errors.map((e) => <p key={e} className="dt-warn">{e}</p>)}
      <Field label="Time Zone"><Select value={prefs.timeZone} options={OPTIONS.timeZone} onChange={(v) => onPref({ timeZone: v })} /></Field>
      <Field label="Date Format"><Select value={prefs.dateFormat} options={OPTIONS.dateFormat} onChange={(v) => onPref({ dateFormat: v })} /></Field>
      <Field label="Language Preference"><Select value={prefs.language} options={OPTIONS.language} onChange={(v) => onPref({ language: v })} /></Field>
      <button className="dt-btn st-main-btn" disabled={busy} onClick={onSave}><Save size={20} /> Save Changes</button>
      {!SERVER.account && <p className="st-note">Name and email cannot be edited yet (no server endpoint). Other choices are saved on this device.</p>}
    </Panel>
  );
}
