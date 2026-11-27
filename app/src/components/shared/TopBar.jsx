// ============================================================
// HOMUNCULUS — TOP BAR
// ============================================================
// Screen chrome: back arrow, title, and the mode's nervous-system
// tagline. Presentational.

export default function TopBar({ title, tagline, onBack, children }) {
  return (
    <header className="top-bar">
      {onBack && (
        <button type="button" className="ghost-btn back-btn" onClick={onBack}>
          ← back
        </button>
      )}
      <div className="titles">
        <h1>{title}</h1>
        {tagline && <p className="tagline">{tagline}</p>}
      </div>
      <div className="top-bar-right">{children}</div>
    </header>
  );
}
