import Field from './Field.jsx';
import Section from './Section.jsx';
import { Shield, Calendar, Doc } from './Icons.jsx';

const CATEGORIES = ['UPI Fraud', 'Phishing', 'Card Fraud', 'Fake Call / Impersonation', 'Investment Scam', 'Other'];

export default function FraudDetails({ bind, today }) {
  return (
    <Section number="2" title="Fraud Details">
      <div className="grid">
        <Field {...bind('category')} label="Fraud Category" as="select" options={CATEGORIES} placeholder="Select category" icon={<Shield />} unsaved />
        <Field {...bind('incidentDate')} label="Incident Date" type="date" max={today} icon={<Calendar />} />
      </div>
      <Field {...bind('title')} label="Complaint Title" placeholder="Enter a short title describing the fraud incident." maxLength={120} icon={<Doc />} />
      <Field {...bind('description')} label="Incident Description" as="textarea" rows={3} maxLength={2000}
        placeholder="Describe what happened and provide details about the suspicious activity..." icon={<Doc />} />
    </Section>
  );
}
