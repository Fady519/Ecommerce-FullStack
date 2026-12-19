import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  HiOutlineHeart, HiHeart, HiOutlineShoppingBag, HiMinus, HiPlus,
  HiOutlineTruck, HiOutlineBanknotes, HiOutlineShieldCheck, HiOutlineLink,
} from 'react-icons/hi2';
import toast from 'react-hot-toast';
import PageTransition from '../../../components/PageTransition';
import SlideProducts from '../../../components/slideProducts/SlideProducts';
import { api } from '../../../services/api';
import { formatPrice, onImageError, productImage, STORE } from '../../../lib/store';
import { useShopActions } from '../../../lib/useShopActions';
import { MAX_PER_LINE } from '../../../components/Context/CartContext';
import ProductReviews from '../../../components/Reviews/ProductReviews';
import { Stars } from '../../../components/Reviews/Stars';
import './ProductDetails.css';

function ProductDetails() {
  const { id } = useParams();
  const productId = Number(id);
  const validId = Number.isInteger(productId) && productId > 0;
  // What the API returned, and for which id (so a new id shows the loading state straight away).
  const [loaded, setLoaded] = useState({ id: null, product: null });
  const [related, setRelated] = useState([]);
  const [qty, setQty] = useState(1);
  const [qtyFor, setQtyFor] = useState(id);
  if (qtyFor !== id) { setQtyFor(id); setQty(1); }

  const product = loaded.id === id ? loaded.product : null;
  const status = !validId ? 'missing' : loaded.id !== id ? 'loading' : product ? 'ready' : 'missing';
  const { inCart, isFavorite, soldOut, add, toggleFavorite } = useShopActions(product);
  const setProduct = (p) => setLoaded({ id, product: p });

  useEffect(() => {
    if (!validId) return undefined;
    let cancelled = false;
    api.products.getById(productId)
      .then((p) => { if (!cancelled) setLoaded({ id, product: p }); })
      .catch(() => { if (!cancelled) setLoaded({ id, product: null }); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!product) return;
    document.title = `${product.name} | ${STORE.name}`;
    api.products.getAll({ typeId: product.productTypeId, pageSize: 11 })
      .then((res) => setRelated((res.data || []).filter((p) => p.id !== product.id).slice(0, 10)))
      .catch(() => setRelated([]));
  }, [product]);

  if (status === 'loading') {
    return (
      <div className="container pd_grid" aria-busy="true">
        <div className="pd_media skeleton" />
        <div className="pd_info">
          {[40, 80, 30, 100, 90, 60].map((w, i) => (
            <div key={i} className="skeleton" style={{ width: `${w}%`, height: i === 1 ? 34 : 14, borderRadius: 6, marginBottom: 16 }} />
          ))}
        </div>
      </div>
    );
  }

  if (status === 'missing') {
    return (
      <div className="container" style={{ padding: '64px 0' }}>
        <div className="empty-state">
          <HiOutlineShoppingBag />
          <h3>This product isn't available</h3>
          <p>It may have sold out for good or been removed from the store.</p>
          <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Browse all products</Link>
        </div>
      </div>
    );
  }

  const left = Math.max(0, product.stock ?? 0);
  const inCartQty = inCart?.quantity || 0;
  const maxQty = Math.max(1, Math.min(MAX_PER_LINE, left - inCartQty));
  const canAdd = !soldOut && left - inCartQty > 0;

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    toast.success('Link copied');
  };

  return (
    <PageTransition key={id}>
      <div className="container">
        <nav className="breadcrumb pd_crumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span>/</span>
          <Link to={`/category/${encodeURIComponent(product.productType)}`}>{product.productType}</Link><span>/</span>
          <span aria-current="page">{product.name}</span>
        </nav>

        <div className="pd_grid">
          <div className="pd_media">
            <img src={productImage(product)} alt={product.name} onError={onImageError} />
          </div>

          <div className="pd_info">
            <Link to={`/category/${encodeURIComponent(product.productBrand)}`} className="pd_brand">{product.productBrand}</Link>
            <h1 className="pd_name">{product.name}</h1>
            {product.ratingCount > 0 && (
              <a href="#reviews" className="pd_rating">
                <Stars value={product.ratingAverage} size={16} />
                <span>{Number(product.ratingAverage).toFixed(1)} · {product.ratingCount} {product.ratingCount === 1 ? 'review' : 'reviews'}</span>
              </a>
            )}
            <p className="pd_price">{formatPrice(product.price)}</p>

            <p className={`pd_stock ${left === 0 ? 'out' : left <= 5 ? 'low' : ''}`}>
              {left === 0 ? 'Out of stock' : left <= 5 ? `Only ${left} left in stock` : 'In stock, ready to ship'}
            </p>

            <p className="pd_desc">{product.description}</p>

            {!soldOut && (
              <div className="pd_buy">
                <div className="qty" aria-label="Quantity">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Less"><HiMinus /></button>
                  <span aria-live="polite">{qty}</span>
                  <button type="button" onClick={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty} aria-label="More"><HiPlus /></button>
                </div>
                <button type="button" className="btn pd_add" onClick={() => add(qty) && setQty(1)} disabled={!canAdd}>
                  <HiOutlineShoppingBag /> {canAdd ? 'Add to cart' : 'All in your cart'}
                </button>
                <button type="button" className={`icon-btn pd_fav ${isFavorite ? 'on' : ''}`} onClick={toggleFavorite}
                  aria-label={isFavorite ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={isFavorite}>
                  {isFavorite ? <HiHeart /> : <HiOutlineHeart />}
                </button>
              </div>
            )}
            {soldOut && (
              <button type="button" className="btn btn-ghost" onClick={toggleFavorite} style={{ marginTop: 20 }}>
                {isFavorite ? <HiHeart /> : <HiOutlineHeart />} {isFavorite ? 'Saved to your wishlist' : 'Save to wishlist'}
              </button>
            )}
            {inCartQty > 0 && <p className="pd_incart">You have {inCartQty} in your cart. <Link to="/cart">View cart</Link></p>}

            <ul className="pd_perks">
              <li><HiOutlineTruck /> Delivery to every governorate in Egypt</li>
              <li><HiOutlineBanknotes /> Cash on delivery or card payment</li>
              <li><HiOutlineShieldCheck /> Secure checkout, card payments handled by Stripe</li>
            </ul>

            <dl className="pd_specs">
              <div><dt>Brand</dt><dd>{product.productBrand}</dd></div>
              <div><dt>Category</dt><dd>{product.productType}</dd></div>
              <div><dt>Item no.</dt><dd>VL-{String(product.id).padStart(5, '0')}</dd></div>
            </dl>

            <button type="button" className="pd_share" onClick={copyLink}><HiOutlineLink /> Copy link</button>
          </div>
        </div>
      </div>

      <ProductReviews productId={product.id}
        onChanged={() => api.products.getById(product.id).then(setProduct).catch(() => {})} />

      <SlideProducts title="You may also like" subtitle={`More from ${product.productType}`} data={related}
        link={`/category/${encodeURIComponent(product.productType)}`} />
    </PageTransition>
  );
}

export default ProductDetails;
