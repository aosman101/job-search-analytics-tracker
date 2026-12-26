/** The standard dashboard panel. `level` keeps the page's heading order correct. */
export default function SectionCard({ title, subtitle, actions = null, children, className = "", level = 3 }) {
  const Heading = `h${level}`;
  return (
    <section className={`section-card ${className}`.trim()}>
      {(title || subtitle || actions) && (
        <div className="section-card__header">
          <div>
            {title && <Heading className="section-card__title">{title}</Heading>}
            {subtitle && <p className="section-card__subtitle">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
