import { Layers, Doc, Image, Check } from './Icons.jsx';

// The API returns only evidenceId and fileName, so size and date are not shown as values.
export default function EvidenceTable({ selected, loading, error, evidence, onRetry }) {
  let note = '';
  if (!selected) note = 'Select a complaint to view or upload supporting evidence.';
  else if (loading) note = 'Loading evidence…';
  else if (!error && evidence.length === 0) note = 'No evidence has been uploaded for this complaint yet.';

  return (
    <section className="ev-card table-card">
      <h3><Layers size={30} /> Uploaded Evidence</h3>
      {error && (
        <p className="err">{error} <button type="button" className="link-btn" onClick={onRetry}>Try again</button></p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr><th>File Name</th><th>File Size</th><th>Upload Date</th><th>Status</th><th>Action</th></tr>
          </thead>
          <tbody>
            {!note && evidence.map((e) => {
              const Icon = /\.pdf$/i.test(e.fileName) ? Doc : Image;
              return (
                <tr key={e.evidenceId}>
                  <td><Icon size={28} /> {e.fileName}</td>
                  <td className="muted">Not provided</td>
                  <td className="muted">Not provided</td>
                  <td><span className="pill"><Check size={18} /> Uploaded</span></td>
                  <td className="muted">—</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {note && <p className="empty">{note}</p>}
    </section>
  );
}
