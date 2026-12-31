export default function InputField({ id, label, icon, right, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <span className="field-icon">{icon}</span>
        <input id={id} {...props} />
        {right}
      </div>
    </div>
  );
}
