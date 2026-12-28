export default function Section({ number, title, children }) {
  return (
    <section className="section">
      <h3><i>{number}</i>{title}</h3>
      {children}
    </section>
  );
}
