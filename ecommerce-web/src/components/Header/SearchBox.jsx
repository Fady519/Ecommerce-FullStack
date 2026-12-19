import { useEffect, useRef, useState } from 'react';
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { formatPrice, onImageError, productImage } from '../../lib/store';

export default function SearchBox() {
  const navigate = useNavigate();
  const location = useLocation();
  const [term, setTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  // Keep the box in sync with the search page, empty it elsewhere (adjusted while rendering when the URL changes).
  const [seenLocation, setSeenLocation] = useState(location);
  if (seenLocation !== location) {
    setSeenLocation(location);
    const query = new URLSearchParams(location.search).get('query') || '';
    setTerm(location.pathname.startsWith('/search') ? query : '');
    setOpen(false);
  }

  useEffect(() => {
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  // Live suggestions, debounced so typing doesn't fire a request per key.
  useEffect(() => {
    const q = term.trim();
    if (q.length < 2) return undefined;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await api.products.getAll({ search: q, pageSize: 6 });
        if (!cancelled) { setSuggestions(res.data || []); setOpen(true); }
      } catch {
        if (!cancelled) setSuggestions([]);
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [term]);

  const submit = (e) => {
    e.preventDefault();
    const q = term.trim();
    if (q) navigate(`/search?query=${encodeURIComponent(q)}`);
    setOpen(false);
  };

  return (
    <div className="search" ref={boxRef}>
      <form onSubmit={submit} role="search">
        <HiOutlineMagnifyingGlass className="search_icon" aria-hidden="true" />
        <input
          type="search"
          name="search"
          aria-label="Search products"
          placeholder="Search phones, perfumes, sneakers…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => term.trim().length >= 2 && suggestions.length > 0 && setOpen(true)}
          autoComplete="off"
        />
      </form>

      {open && term.trim().length >= 2 && suggestions.length > 0 && (
        <ul className="search_suggestions">
          {suggestions.map((item) => (
            <li key={item.id}>
              <Link to={`/products/${item.id}`} onClick={() => setOpen(false)}>
                <img src={productImage(item)} alt="" onError={onImageError} />
                <span className="s_name">{item.name}</span>
                <span className="s_meta">{item.productBrand} · {formatPrice(item.price)}</span>
              </Link>
            </li>
          ))}
          <li className="search_all">
            <button type="button" onClick={submit}>See all results for “{term.trim()}”</button>
          </li>
        </ul>
      )}
    </div>
  );
}
