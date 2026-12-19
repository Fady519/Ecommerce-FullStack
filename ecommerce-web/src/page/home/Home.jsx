import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiArrowRight } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import SlideProducts from '../../components/slideProducts/SlideProducts';
import SlideProductLoading from '../../components/slideProducts/SlideProductLoading';
import { api } from '../../services/api';
import { asList, onImageError, productImage, STORE } from '../../lib/store';
import './HomePage.css';

// Categories whose photos make the best first impression (any others follow, biggest first).
const HERO_CATEGORIES = ['Smartphones', 'Beauty & Fragrance', 'Watches & Jewelry', 'Shoes', 'Laptops & Tablets'];

const fmt = (n) => (n == null ? '–' : n.toLocaleString('en-US'));

export default function Home() {
  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);   // [{ id, name, count, cover, products }]
  const [newArrivals, setNewArrivals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [statsRes, typesRes] = await Promise.all([
          api.products.getStats().catch(() => null),
          api.products.getTypes(),
        ]);
        const types = asList(typesRes);
        // One small request per category: its real product count and a few products for the shelves.
        const groups = await Promise.all(types.map(async (t) => {
          try {
            const res = await api.products.getAll({ typeId: t.id, pageSize: 10, sort: 'Newest' });
            return { ...t, count: res.count, products: res.data || [] };
          } catch {
            return { ...t, count: 0, products: [] };
          }
        }));
        if (cancelled) return;
        setStats(statsRes);
        // "Just arrived": the newest products, taken from every category in turn so one category can't fill the row.
        const mixed = [];
        for (let i = 0; mixed.length < 12 && groups.some((g) => g.products[i]); i++)
          groups.forEach((g) => { if (g.products[i] && mixed.length < 12) mixed.push(g.products[i]); });
        setNewArrivals(mixed);
        setCategories(groups.filter((g) => g.count > 0));
      } catch (err) {
        console.error('Could not load the home page:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    window.addEventListener('catalog-updated', load);
    return () => { cancelled = true; window.removeEventListener('catalog-updated', load); };
  }, []);

  // Pictures for the hero: the newest product of three different categories.
  const rank = (c) => { const i = HERO_CATEGORIES.indexOf(c.name); return i === -1 ? 99 : i; };
  const heroPicks = categories.filter((c) => c.products[0])
    .sort((a, b) => rank(a) - rank(b) || b.count - a.count).slice(0, 3).map((c) => c.products[0]);
  // The biggest categories get their own shelf.
  const shelves = [...categories].sort((a, b) => b.count - a.count).slice(0, 3);

  return (
    <PageTransition>
      <section className="hero">
        <div className="container hero_grid">
          <div className="hero_copy">
            <span className="eyebrow">New in at {STORE.name}</span>
            <h1 className="display">Everyday things,<br />chosen well.</h1>
            <p>
              Phones and laptops, fragrance and skincare, shoes, watches and pieces for your home.
              Pay by card or cash on delivery, anywhere in Egypt.
            </p>
            <div className="hero_actions">
              <Link to="/category/all" className="btn">Shop all products <HiArrowRight /></Link>
              <a href="#categories" className="btn btn-ghost">Browse categories</a>
            </div>
            <dl className="hero_stats">
              <div><dt>Products</dt><dd>{fmt(stats?.products)}</dd></div>
              <div><dt>Categories</dt><dd>{fmt(stats?.categories)}</dd></div>
              <div><dt>Brands</dt><dd>{fmt(stats?.brands)}</dd></div>
            </dl>
          </div>

          <div className="hero_art" aria-hidden={heroPicks.length === 0}>
            {heroPicks.length === 0
              ? [0, 1, 2].map((i) => <div key={i} className={`hero_tile t${i} skeleton`} />)
              : heroPicks.map((p, i) => (
                <Link key={p.id} to={`/products/${p.id}`} className={`hero_tile t${i}`}>
                  <img src={productImage(p)} alt={p.name} onError={onImageError} />
                  <span className="hero_tile_label">{p.productType}</span>
                </Link>
              ))}
          </div>
        </div>
      </section>

      <section className="section" id="categories">
        <div className="container">
          <div className="section-head">
            <div>
              <h2>Shop by category</h2>
              <p>Everything in the store, sorted the way you shop.</p>
            </div>
            <Link to="/category/all" className="link-arrow">All products <HiArrowRight /></Link>
          </div>

          <div className="cat_grid">
            {loading
              ? Array.from({ length: 8 }, (_, i) => <div key={i} className="cat_tile skeleton" />)
              : categories.map((c) => (
                <Link key={c.id} to={`/category/${encodeURIComponent(c.name)}`} className="cat_tile">
                  <div className="cat_img">
                    {c.products[0] && <img src={productImage(c.products[0])} alt="" loading="lazy" onError={onImageError} />}
                  </div>
                  <div className="cat_text">
                    <strong>{c.name}</strong>
                    <small>{c.count} {c.count === 1 ? 'product' : 'products'}</small>
                  </div>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {loading ? (
        <section className="section"><div className="container"><SlideProductLoading /></div></section>
      ) : (
        <>
          <SlideProducts title="Just arrived" subtitle="New in, across every category." data={newArrivals}
            link="/category/all" />
          {shelves.map((c) => (
            <SlideProducts key={c.id} title={c.name} data={c.products}
              link={`/category/${encodeURIComponent(c.name)}`} linkLabel={`All ${c.count}`} />
          ))}
        </>
      )}
    </PageTransition>
  );
}
