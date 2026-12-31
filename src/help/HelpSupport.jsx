import { useEffect, useState } from 'react';
import Icon from '../icons.jsx';
import PortalLayout from '../complaints/PortalLayout.jsx';
import { authRequest } from '../auth/authService.js';
import { ROUTES } from '../routes.js';
import { searchFaqs } from './faqs.js';
import SupportForm from './SupportForm.jsx';
import './help.css';

const EMAIL = import.meta.env.VITE_SUPPORT_EMAIL;
const CARDS = [
  ['report', 'Complaint Assistance', ['File a complaint.', 'Understand complaint status.', 'Update complaint details.'], [['Learn More', 'complaints']]],
  ['upload', 'Evidence Upload', ['Upload supporting documents.', 'Supported file formats.', 'Resolve upload issues.'], [['Learn More', 'evidence']]],
  ['shieldLock', 'Account & Security', ['Account verification.', 'Password assistance.', 'Account privacy.'], [['Learn More', 'profile']]],
  ['docSearch', 'Investigation Updates', ['Track complaint progress.', 'Understand status updates.', 'View investigation notifications.'], [['My Complaints', 'complaints'], ['Notifications', 'notifications']]],
];

export default function HelpSupport() {
  const [top, setTop] = useState('');
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [complaints, setComplaints] = useState([]);
  useEffect(() => { authRequest('/complaints').then((d) => setComplaints(d.complaints), () => {}); }, []);
  const results = searchFaqs(term);
  const toComplaints = () => window.location.assign(`${ROUTES.complaints}?q=${encodeURIComponent(top)}`);

  return (
    <PortalLayout active="help" title="Help & Support" query={top} setQuery={setTop} onSearch={toComplaints}>
      {({ go, openNotes }) => <>
        <section className="box hero">
          <Icon name="help" />
          <div><h1>Help & <b>Support</b></h1><p>Need assistance? Find answers to common questions or contact our support team.</p></div>
          <span className="crest"><Icon name="shield" /></span>
        </section>
        <form className="box" role="search" onSubmit={(e) => { e.preventDefault(); setTerm(text); }}>
          <h2>How can we help you?</h2>
          <div className="filters">
            <input type="search" aria-label="Search help" placeholder="Search for help, FAQs or common issues..." value={text}
              onChange={(e) => { setText(e.target.value); setTerm(e.target.value); }} />
            {text && <button type="button" className="btn" onClick={() => { setText(''); setTerm(''); }}>Clear</button>}
            <button className="btn solid">Search</button>
          </div>
        </form>
        <section className="cards">
          {CARDS.map(([icon, title, points, links]) => (
            <article className="box" key={title}>
              <Icon name={icon} />
              <div><h3>{title}</h3><ul>{points.map((p) => <li key={p}>{p}</li>)}</ul>
                {links.map(([label, key]) => (
                  <button key={key} onClick={() => (key === 'notifications' ? openNotes() : go(key))}>{label} →</button>
                ))}</div>
            </article>
          ))}
        </section>
        <div className="columns">
          <section className="box faq">
            <h2><Icon name="help" />Frequently Asked Questions</h2>
            {results.length === 0 && <p role="status">No answers match “{term}”. Try another word.</p>}
            {results.map(([q, a]) => <details name="faq" key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </section>
          <div className="right">
            <section className="box">
              <h2>Still Need Help?</h2><p>Our support team is here to assist you.</p>
              <div className="contact">
                <div><Icon name="mail" /><h3>Email Support</h3>{EMAIL ? <a href={`mailto:${EMAIL}`}>{EMAIL}</a> : <p>Email not available yet.</p>}</div>
                <div><Icon name="help" /><h3>Support Centre</h3><p>Contact our assistance team. Start with the FAQs on this page.</p></div>
                <div><Icon name="report" /><h3>Submit a Support Request</h3>
                  <button className="btn solid" onClick={() => { document.getElementById('support').scrollIntoView(); document.getElementById('subject').focus({ preventScroll: true }); }}>Create Support Ticket →</button></div>
              </div>
            </section>
            <SupportForm complaints={complaints} />
          </div>
        </div>
        <footer>
          <div><Icon name="shield" />Need help? DigiTrace Support is here for you.</div>
          <div><Icon name="shield" />Your Security and Privacy Matter to Us.</div>
        </footer>
      </>}
    </PortalLayout>
  );
}
