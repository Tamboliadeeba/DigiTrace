import { LayoutGrid } from 'lucide-react';
import { Field, Panel, Select } from './ui';
import { OPTIONS } from '../../shared/preferences';
import { SERVER } from '../config';

const FIELDS = [
  ['defaultView', 'Default Dashboard View'], ['analyticsDisplay', 'Analytics Display Preferences'],
  ['rowsPerPage', 'Table Rows Per Page'], ['dateRange', 'Default Date Range'],
];

export default function DashboardCustomization({ prefs, onPref }) {
  return (
    <Panel Icon={LayoutGrid} title="Dashboard Customization" className="st-dashboard">
      {FIELDS.map(([key, label]) => (
        <Field key={key} label={label}>
          <Select value={prefs[key]} options={OPTIONS[key]} onChange={(v) => onPref({ [key]: v })} />
        </Field>
      ))}
      {!SERVER.dashboard && <p className="st-note">Saved on this device only.</p>}
    </Panel>
  );
}
