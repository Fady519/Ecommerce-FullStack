import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { HiOutlineShoppingBag, HiXMark } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import Product from '../../components/slideProducts/Product';
import SlideProductLoading, { ProductCardSkeleton } from '../../components/slideProducts/SlideProductLoading';
import { api } from '../../services/api';
import { asList } from '../../lib/store';
import ScrollRow from '../../components/ScrollRow';
import './CategoryPage.css';

const PAGE_SIZE = 24;
const SORTS = [
  { value: '', label: 'Newest first' },
  { value: 'PriceAsc', label: 'Price: low to high' },
  { value: 'PriceDesc', label: 'Price: high to low' },
  { value: 'NameAsc', label: 'Name: A to Z' },
];

/**
 * The catalog. The route names a category or a brand (/category/Shoes, /category/Apple) or "all";
 * brand and sort live in the query string so a filtered page can be shared or refreshed.
 * More products load by themselves as you scroll (24 at a time).
 */
export default function CategoryPage() {
  const { category = 'all' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [types, setTypes] = useState(null);
  const [brands, setBrands] = useState(null);
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    Promise.all([api.products.getTypes(), api.products.getBrands()])
      .then(([t, b]) => { setTypes(asList(t)); setBrands(asList(b)); })
      .catch(() => { setTypes([]); setBrands([]); });
  }, []);

  // Work out what the URL asks for.
  const routeName = decodeURIComponent(category);
  const routeType = types?.find((t) => t.name.toLowerCase() === routeName.toLowerCase());
  const routeBrand = !routeType ? brands?.find((b) => b.name.toLowerCase() === routeName.toLowerCase()) : null;
  const brandId = routeBrand?.id ?? (Number(searchParams.get('brandId')) || null);
  const typeId = routeType?.id ?? null;
  const sort = searchParams.get('sort') || '';
  const ready = types !== null && brands !== null;
  const unknownRoute = ready && routeName !== 'all' && !routeType && !routeBrand;

  const fetchPage = useCallback((pageIndex) => api.products.getAll({
    pageIndex, pageSize: PAGE_SIZE, typeId: typeId || undefined, brandId: brandId || undefined, sort: sort || 'Newest',
  }), [typeId, brandId, sort]);

  // First page whenever the filters change.
  useEffect(() => {
    if (!ready || unknownRoute) return;
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchPage(1)
      .then((res) => { if (!cancelled) { setItems(res.data || []); setCount(res.count || 0); setPage(1); } })
      .catch(() => { if (!cancelled) { setItems([]); setCount(0); setError(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ready, unknownRoute, fetchPage]);

  const hasMore = items.length < count;

  const loadMore = useCallback(async () => {
    if (loadingMore || loading || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchPage(page + 1);
      setItems((prev) => [...prev, ...(res.data || []).filter((p) => !prev.some((x) => x.id === p.id))]);
      setCount(res.count || 0);
      setPage((p) => p + 1);
    } catch {
      setError(true);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, loading, hasMore, fetchPage, page]);

  // Infinite scroll: load the next page when the end of the grid comes into view.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver((entries) => { if (entries[0].isIntersecting) loadMore(); }, { rootMargin: '600px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  const setQuery = (changes) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setSearchParams(next, { replace: true });
  };

  const title = routeType?.name || routeBrand?.name || 'All products';
  const subtitle = routeType
    ? `Our ${routeType.name.toLowerCase()} collection, with live stock and prices in EGP.`
    : routeBrand ? `Everything from ${routeBrand.name} at Velora.` : 'The whole store in one place. Filter by category or brand.';
  const activeBrand = brands?.find((b) => b.id === brandId);

  if (unknownRoute) {
    return (
      <div className="container" style={{ padding: '64px 0' }}>
        <div className="empty-state">
          <HiOutlineShoppingBag />
          <h3>We couldn't find “{routeName}”</h3>
          <p>That category or brand doesn't exist anymore.</p>
          <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>See all products</Link>
        </div>
      </div>
    );
  }

  return (
    <PageTransition key={category}>
      <div className="container">
        <header className="page-head">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link><span>/</span>
            {routeName !== 'all' ? <><Link to="/category/all">Shop</Link><span>/</span><span>{title}</span></> : <span>Shop</span>}
          </nav>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>

        <ScrollRow className="catalog_chips" label="Categories">
          <Link role="listitem" to={`/category/all${sort ? `?sort=${sort}` : ''}`} className={`chip ${!typeId && !routeBrand ? 'active' : ''}`}>All</Link>
          {(types || []).map((t) => (
            <Link role="listitem" key={t.id} to={`/category/${encodeURIComponent(t.name)}${sort ? `?sort=${sort}` : ''}`}
              className={`chip ${typeId === t.id ? 'active' : ''}`}>{t.name}</Link>
          ))}
        </ScrollRow>

        <div className="catalog_toolbar">
          <p className="catalog_count" aria-live="polite">
            {loading ? 'Loading…' : `${count} ${count === 1 ? 'product' : 'products'}`}
          </p>
          <div className="catalog_controls">
            {!routeBrand && (
              <label className="ctl">
                <span>Brand</span>
                <select className="select" value={brandId || ''} onChange={(e) => setQuery({ brandId: e.target.value })}>
                  <option value="">All brands</option>
                  {(brands || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </label>
            )}
            <label className="ctl">
              <span>Sort</span>
              <select className="select" value={sort} onChange={(e) => setQuery({ sort: e.target.value })}>
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          </div>
        </div>

        {(activeBrand && !routeBrand) && (
          <div className="active_filters">
            <button type="button" className="chip" onClick={() => setQuery({ brandId: '' })}>
              Brand: {activeBrand.name} <HiXMark />
            </button>
          </div>
        )}

        {loading ? (
          <SlideProductLoading count={8} />
        ) : items.length > 0 ? (
          <>
            <div className="product-grid">
              {items.map((item) => <Product item={item} key={item.id} />)}
              {loadingMore && Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={`s${i}`} />)}
            </div>
            <div ref={sentinelRef} className="catalog_more">
              {hasMore ? (
                <button type="button" className="btn btn-ghost" onClick={loadMore} disabled={loadingMore}>
                  {loadingMore ? 'Loading…' : `Show more (${count - items.length} left)`}
                </button>
              ) : (
                count > PAGE_SIZE && <p>You've seen all {count} products.</p>
              )}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <HiOutlineShoppingBag />
            <h3>{error ? 'The store is taking a moment' : 'Nothing here yet'}</h3>
            <p>{error ? 'We could not load the products. Please try again in a few seconds.' : 'No products match these filters.'}</p>
            <button type="button" className="btn" style={{ margin: '0 auto' }}
              onClick={() => (error ? window.location.reload() : navigate('/category/all'))}>
              {error ? 'Try again' : 'Clear filters'}
            </button>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
