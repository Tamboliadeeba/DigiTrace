import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar.jsx';
import Topbar from '../components/Topbar.jsx';
import Breadcrumb from '../components/Breadcrumb.jsx';
import ComplaintSelector from '../components/ComplaintSelector.jsx';
import Dropzone from '../components/Dropzone.jsx';
import EvidenceTable from '../components/EvidenceTable.jsx';
import { Cloud, Doc, Shield } from '../components/Icons.jsx';
import { listComplaints, getComplaint } from '../services/complaintService.js';
import { uploadEvidence, fileError } from '../services/evidenceService.js';
import { useNotifications } from '../hooks.js';
import './SubmitComplaint.css'; // shared sidebar, topbar and layout styles
import './UploadEvidence.css';

function Hero() {
  return (
    <div className="banner">
      <Cloud size={92} className="hero-cloud" />
      <div className="banner-text">
        <h1>Upload Supporting <em>Evidence</em></h1>
        <p>Upload relevant documents and transaction records to support your financial fraud complaint.</p>
      </div>
      <svg className="banner-art" viewBox="0 0 320 110" aria-hidden="true">
        <g fill="var(--royal)">
          {Array.from({ length: 220 }, (_, i) => [(i % 22) * 14, Math.floor(i / 22) * 11 + 6])
            .filter(([x, y]) => Math.sin(x / 30) + Math.cos(y / 14) > 0)
            .map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.300" />)}
        </g>
        <ellipse cx="205" cy="58" rx="95" ry="24" fill="none" stroke="var(--cyan)" strokeWidth="1.500" transform="rotate(-10 205 58)" />
        <path d="M205 8l45 16v30c0 25-20 43-45 52-25-9-45-27-45-52V24z" fill="var(--midnight)" stroke="var(--cyan)" strokeWidth="3" />
        <g fill="none" stroke="var(--lightblue)" strokeWidth="2" strokeLinecap="round">
          {[8, 15, 22].map((r) => <path key={r} d={`M${205 - r} ${58 + r / 2}V54a${r} ${r} 0 01${2 * r} 0v${r / 2}`} />)}
          <path d="M205 54v18" />
        </g>
        <circle cx="297" cy="42" r="4" fill="var(--gold)" />
      </svg>
    </div>
  );
}

export default function UploadEvidence() {
  const navigate = useNavigate();
  const notifications = useNotifications();
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 768);
  const [list, setList] = useState({ items: [], loading: true, error: '' });
  const [selected, setSelected] = useState('');
  const [detail, setDetail] = useState({ data: null, loading: false, error: '' });
  const [files, setFiles] = useState([]);
  const [description, setDescription] = useState(''); // UI only: never sent
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ text: '', ok: false });
  const sending = useRef(false);
  const latest = useRef(''); // ignores a slow response for a previously selected complaint

  const loadList = useCallback(async () => {
    setList((l) => ({ ...l, loading: true, error: '' }));
    try {
      const data = await listComplaints();
      setList({ items: data?.complaints || [], loading: false, error: '' });
    } catch (e) {
      setList({ items: [], loading: false, error: e.message });
    }
  }, []);
  useEffect(() => { loadList(); }, [loadList]);

  const loadDetail = useCallback(async (id) => {
    latest.current = id;
    setDetail((d) => ({ data: d.data?.complaintId === id ? d.data : null, loading: true, error: '' }));
    try {
      const data = await getComplaint(id);
      if (latest.current === id) setDetail({ data, loading: false, error: '' });
    } catch (e) {
      if (latest.current === id) setDetail({ data: null, loading: false, error: e.message });
    }
  }, []);

  function select(id) {
    if (id === selected) return;
    // files chosen for one complaint must not silently go to another
    setSelected(id);
    setFiles([]);
    setConfirmed(false);
    setDescription('');
    setMessage({ text: '', ok: false });
    loadDetail(id);
  }

  const patch = (file, change) => setFiles((l) => l.map((it) => (it.file === file ? { ...it, ...change } : it)));
  const fail = (text) => setMessage({ text, ok: false });

  async function upload(e) {
    e.preventDefault();
    if (sending.current) return;
    setMessage({ text: '', ok: false });
    if (!selected || detail.data?.complaintId !== selected) return fail('Please select a valid complaint.');
    if (files.length === 0) return fail('Please select at least one file.');
    const invalid = files.map((it) => fileError(it.file)).find(Boolean);
    if (invalid) return fail(invalid);
    if (!confirmed) return fail('Please confirm that these files are relevant to your complaint.');

    sending.current = true;
    setBusy(true);
    let uploaded = 0;
    let failed = 0;
    let lost = false;
    // one request per file: the contract accepts a single "file" field
    for (const { file } of files) {
      patch(file, { status: 'uploading', progress: 0, error: '' });
      try {
        await uploadEvidence(selected, file, (progress) => patch(file, { progress }));
        uploaded += 1;
        setFiles((l) => l.filter((it) => it.file !== file));
      } catch (err) {
        failed += 1;
        lost = lost || err.status === 0;
        const known = { 400: 'Wrong file type.', 404: 'Complaint not found or not yours.', 413: 'File is larger than 5 MB.' };
        patch(file, { status: 'failed', error: err.status === 0 ? err.message : known[err.status] || err.message });
      }
    }
    await loadDetail(selected);
    sending.current = false;
    setBusy(false);

    if (!failed) setMessage({ ok: true, text: `${uploaded} file(s) uploaded to ${selected}.` });
    else if (lost) fail('Connection problem. Check the Uploaded Evidence table before retrying.');
    else fail(`${uploaded} uploaded, ${failed} failed. Remove the failed file or try again.`);
  }

  function cancel() {
    setFiles([]);
    if (window.history.length > 1) navigate(-1);
    else navigate('/user/dashboard');
  }

  return (
    <div className={`portal evidence${collapsed ? ' collapsed' : ''}`}>
      <Sidebar unread={notifications.unread} />
      <div className="main">
        <Topbar title="Upload Evidence" onMenu={() => setCollapsed((c) => !c)} notifications={notifications} />
        <form className="content" onSubmit={upload} noValidate>
          <Breadcrumb current="Upload Evidence" />
          <Hero />

          <div className="two top">
            <ComplaintSelector complaints={list.items} loading={list.loading} error={list.error}
              selected={selected} onSelect={select} onRetry={loadList} disabled={busy} />
            <Dropzone items={files} setItems={setFiles} busy={busy} />
          </div>

          <EvidenceTable selected={selected} loading={detail.loading} error={detail.error}
            evidence={detail.data?.evidence || []} onRetry={() => loadDetail(selected)} />

          <div className="two bottom">
            <section className="ev-card secure">
              <i><Shield size={44} /></i>
              <div>
                <h3>Your Evidence Is Secure</h3>
                <p>Your uploaded documents are securely associated with your complaint and accessible only to authorized personnel.</p>
              </div>
            </section>
            <section className="ev-card">
              <h3><Doc size={28} /> Evidence Description</h3>
              <textarea rows={2} maxLength={500} value={description} aria-label="Evidence description"
                placeholder="Briefly describe what this document or screenshot demonstrates..."
                onChange={(e) => setDescription(e.target.value)} />
              <small className="gold">The description is not saved yet.</small>
              <label className="confirm">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                I confirm that these files are relevant to my selected complaint.
              </label>
            </section>
          </div>

          {message.text && <p className={message.ok ? 'success' : 'alert'} role="status">{message.text}</p>}

          <div className="buttons">
            <button type="button" className="secondary" disabled={busy} onClick={cancel}>Cancel</button>
            <button type="submit" className="primary" disabled={busy}>
              <Cloud /> {busy ? 'Uploading…' : 'Upload Evidence →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
