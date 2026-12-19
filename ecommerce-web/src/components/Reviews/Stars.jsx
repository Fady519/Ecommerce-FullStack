import { HiStar } from 'react-icons/hi2';

/** Read-only stars (supports halves visually by width). */
export function Stars({ value = 0, size = 14, label }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / 5) * 100));
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={label || `${Number(value).toFixed(1)} out of 5 stars`}>
      <span className="stars_bg">{[0, 1, 2, 3, 4].map((i) => <HiStar key={i} />)}</span>
      <span className="stars_fg" style={{ width: `${pct}%` }}>{[0, 1, 2, 3, 4].map((i) => <HiStar key={i} />)}</span>
    </span>
  );
}

/** Star picker for writing a review. */
export function StarInput({ value, onChange }) {
  return (
    <div className="star_input" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>
          <HiStar />
        </button>
      ))}
    </div>
  );
}
