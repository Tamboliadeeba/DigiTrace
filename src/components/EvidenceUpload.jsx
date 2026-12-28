import { useRef, useState } from 'react';
import Section from './Section.jsx';
import { Cloud } from './Icons.jsx';
import { fileError } from '../services/evidenceService.js';

// items: [{ file, progress, status: 'ready' | 'uploading' | 'done' | 'failed', error }]
export default function EvidenceUpload({ items, setItems, locked }) {
  const input = useRef(null);
  const [errors, setErrors] = useState([]);
  const [over, setOver] = useState(false);

  function add(fileList) {
    if (locked) return;
    const files = [...fileList];
    setErrors(files.map(fileError).filter(Boolean));
    setItems((old) => [
      ...old,
      ...files
        .filter((f) => !fileError(f) && !old.some((o) => o.file.name === f.name && o.file.size === f.size))
        .map((file) => ({ file, progress: 0, status: 'ready' })),
    ]);
  }

  return (
    <Section number="3" title="Upload Supporting Evidence">
      <div className={`dropzone${over ? ' over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
        <Cloud size={60} />
        <div>
          <p>Drag and drop files here</p>
          <p>or <button type="button" className="browse" disabled={locked} onClick={() => input.current.click()}>Browse Files</button></p>
        </div>
        <small>Supported formats: PDF, PNG, JPG (max 5 MB each)</small>
        <input ref={input} type="file" hidden multiple accept=".pdf,.png,.jpg,.jpeg"
          onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {errors.map((m) => <p className="err" key={m}>{m}</p>)}
      <ul className="files">
        {items.map((it, i) => (
          <li key={it.file.name + it.file.size}>
            <span>{it.file.name}</span>
            {it.status === 'uploading' && <progress value={it.progress} max="100" />}
            {it.status === 'done' && <b>Uploaded</b>}
            {it.status === 'failed' && <em className="err">{it.error}</em>}
            {!locked && it.status !== 'done' && (
              <button type="button" aria-label={`Remove ${it.file.name}`}
                onClick={() => setItems((old) => old.filter((_, j) => j !== i))}>✕</button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}
