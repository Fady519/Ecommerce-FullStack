import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HiOutlineMagnifyingGlass } from 'react-icons/hi2';
import PageTransition from '../components/PageTransition';
import Product from '../components/slideProducts/Product';
import SlideProductLoading from '../components/slideProducts/SlideProductLoading';
import { api } from '../services/api';

const PAGE_SIZE = 24;

export default function SearchResults() {
  const location = useLocation();
  const query = new URLSearchParams(location.search).get('query')?.trim() || '';
  const [results, setResults] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!query) { setResults([]); setCount(0); setLoading(false); return; }
    setLoading(true);
    api.products.getAll({ search: query, pageSize: PAGE_SIZE })
      .then((res) => { if (!cancelled) { setResults(res.data || []); setCount(res.count || 0); setPage(1); } })
      .catch(() => { if (!cancelled) { setResults([]); setCount(0); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [query]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const res = await api.products.getAll({ search: query, pageSize: PAGE_SIZE, pageIndex: page + 1 });
      setResults((prev) => [...prev, ...(res.data || [])]);
      setPage((p) => p + 1);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <PageTransition key={query}>
      <div className="container">
        <header className="page-head">
          <h1>{query ? <>Results for “{query}”</> : 'Search'}</h1>
          {!loading && query && <p>{count} {count === 1 ? 'product' : 'products'} found</p>}
        </header>

        {loading ? (
          <SlideProductLoading count={8} />
        ) : results.length > 0 ? (
          <>
            <div className="product-grid">
              {results.map((item) => <Product key={item.id} item={item} />)}
            </div>
            {results.length < count && (
              <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 36 }}>
                <button type="button" className="btn btn-ghost" onClick={more} disabled={loadingMore}>
                  {loadingMore ? 'Loading…' : `Show more (${count - results.length} left)`}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <HiOutlineMagnifyingGlass />
            <h3>{query ? 'No matches' : 'What are you looking for?'}</h3>
            <p>{query ? 'Try a shorter word, a brand name, or browse the categories instead.' : 'Use the search bar at the top to find products and brands.'}</p>
            <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Browse all products</Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
