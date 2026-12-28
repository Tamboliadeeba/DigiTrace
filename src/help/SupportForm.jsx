import { useState } from 'react';

const EMPTY = { subject: '', complaint: '', category: '', issue: '' };
const CATEGORIES = ['Complaint Assistance', 'Evidence Upload', 'Account & Security', 'Investigation Updates', 'Other'];

export default function SupportForm({ complaints }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const reset = () => { setForm(EMPTY); setErrors({}); setMessage(''); };
  const bind = (k) => ({ id: k, value: form[k], 'aria-invalid': !!errors[k], onChange: (e) => { setForm({ ...form, [k]: e.target.value }); setMessage(''); } });
  const field = (k, label, control) => (
    <div><label htmlFor={k}>{label}</label>{control}{errors[k] && <small role="alert">{errors[k]}</small>}</div>
  );

  function submit(e) {
    e.preventDefault();
    const found = {};
    if (!form.subject.trim()) found.subject = 'Enter a subject.';
    if (!form.category) found.category = 'Choose a category.';
    if (!form.issue.trim()) found.issue = 'Describe your issue.';
    setErrors(found);
    // No support endpoint exists in API contract v1, so nothing is sent.
    setMessage(Object.keys(found).length ? '' : 'Not sent. Online support requests are not available yet.');
  }

  return (
    <form id="support" className="box support" onSubmit={submit} noValidate>
      <h2>Raise a Support Request</h2>
      <p className="pending">Online submission is coming soon. Requests are not sent yet.</p>
      {field('subject', 'Subject', <input {...bind('subject')} placeholder="Enter subject..." />)}
      {field('complaint', 'Related Complaint ID (optional)', <><input {...bind('complaint')} list="ids" />
        <datalist id="ids">{complaints.map((c) => <option key={c.complaintId} value={c.complaintId}>{c.title}</option>)}</datalist></>)}
      {field('category', 'Issue Category', <select {...bind('category')}><option value="">Select category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>)}
      {field('issue', 'Describe Your Issue', <textarea {...bind('issue')} rows="2" placeholder="Write your issue here..." />)}
      <p role="status">{message}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={() => { reset(); window.scrollTo(0, 0); }}>Cancel</button>
        <button type="button" className="btn" onClick={reset}>Clear</button>
        <button className="btn solid">Submit Request →</button>
      </div>
    </form>
  );
}
