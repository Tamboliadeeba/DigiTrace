export default function CardHeader({ Icon, title, gold, children }) {
  return (
    <div className="dt-card-head">
      <Icon size={24} className={gold ? 'dt-gold' : 'dt-cyan'} />
      <h3>{title}</h3>
      {children && <div className="dt-card-tools">{children}</div>}
    </div>
  );
}
