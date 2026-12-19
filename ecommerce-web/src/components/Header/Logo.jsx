import { Link } from 'react-router-dom';
import { STORE } from '../../lib/store';

export default function Logo({ onClick }) {
  return (
    <Link to="/" className="logo" aria-label={`${STORE.name} home`} onClick={onClick}>
      <svg className="logo_mark" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" />
        <path d="M18 19h7.5L32 38.5 38.5 19H46L35.5 46h-7z" />
        <circle cx="46" cy="44" r="4" />
      </svg>
      <span className="logo_word">{STORE.name}</span>
    </Link>
  );
}
