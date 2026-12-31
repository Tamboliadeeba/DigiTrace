export default function Field({ id, label, icon, error, unsaved, as = 'input', options, placeholder, ...props }) {
  const Tag = as;
  return (
    <div className="field">
      <label htmlFor={id}>{label}{unsaved && <small> · not saved yet</small>}</label>
      <div className={`box${error ? ' invalid' : ''}`}>
        <span>{icon}</span>
        {as === 'select' ? (
          <select id={id} {...props}>
            <option value="">{placeholder}</option>
            {options.map((o) => <option key={o}>{o}</option>)}
          </select>
        ) : (
          <Tag id={id} placeholder={placeholder} aria-invalid={!!error} {...props} />
        )}
      </div>
      {error && <em className="err">{error}</em>}
    </div>
  );
}
