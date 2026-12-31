import { useRef, useState } from 'react';
import { Cloud, Folder } from './Icons.jsx';
import { fileError } from '../services/evidenceService.js';

const size = (n) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`);

export default function Dropzone({ items, setItems, busy }) {
  const input = useRef(null);
  const [errors, setErrors] = useState([]);
  const [over, setOver] = useState(false);

  function add(fileList) {
    if (busy) return;
    const files = [...fileList];
    setErrors(files.map(fileError).filter(Boolean));
    setItems((old) => [
      ...old,
      ...files
        .filter((f) => !fileError(f) && !old.some((o) => o.file.name === f.name && o.file.size === f.size))
        .map((file) => ({ file, progress: 0, status: 'ready', error: '' })),
    ]);
  }

  return (
    <section className={`ev-card zone${over ? ' over' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
      <div className="zone-inner">
        <Cloud size={96} />
        <h3>Drag &amp; Drop Your Files Here</h3>
        <span>or</span>
        <button type="button" className="browse-btn" disabled={busy} onClick={() => input.current.click()}>
          <Folder /> Browse Files
        </button>
        <small>Supported formats: PDF, PNG, JPG<br />Maximum file size: 5 MB per file</small>
        <input ref={input} type="file" hidden multiple accept=".pdf,.png,.jpg"
          onChange={(e) => { add(e.target.files); e.target.value = ''; }} />

        {errors.map((m) => <p className="err" key={m}>{m}</p>)}
        {items.length > 0 && (
          <ul className="files">
            {items.map((it) => (
              <li key={it.file.name + it.file.size}>
                <span>{it.file.name} ({size(it.file.size)})</span>
                {it.status === 'uploading' && <progress value={it.progress} max="100" />}
                {it.status === 'failed' && <em className="err">{it.error}</em>}
                {!busy && (
                  <button type="button" aria-label={`Remove ${it.file.name}`}
                    onClick={() => setItems((old) => old.filter((o) => o.file !== it.file))}>✕</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
