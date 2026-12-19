import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HiMinus, HiPlus, HiOutlineShoppingBag, HiOutlineTrash, HiOutlineLockClosed } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import { CartContext } from '../../components/Context/CartContext';
import { AuthContext } from '../../components/Context/AuthContext';
import { api } from '../../services/api';
import { asList, formatPrice, onImageError, productImage } from '../../lib/store';
import './Cart.css';

export default function Cart() {
  const navigate = useNavigate();
  const { isAuthenticated } = useContext(AuthContext);
  const { cartItems, increaseQuantity, decreaseQuantity, removeFromCart, refreshItems } = useContext(CartContext);
  const [unavailable, setUnavailable] = useState([]);
  const [delivery, setDelivery] = useState([]);

  // Prices and stock can change after something was put in the cart: check them against the store.
  const ids = cartItems.map((i) => i.id).join(',');
  useEffect(() => {
    if (!ids) return;
    let cancelled = false;
    Promise.allSettled(ids.split(',').map((id) => api.products.getById(Number(id)))).then((results) => {
      if (cancelled) return;
      const fresh = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
      const missing = ids.split(',').map(Number).filter((id) => !fresh.some((p) => p.id === id));
      setUnavailable(missing);
      refreshItems(fresh);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  useEffect(() => {
    api.orders.getDeliveryMethods().then((d) => setDelivery(asList(d))).catch(() => {});
  }, []);

  const lines = cartItems.map((item) => {
    const gone = unavailable.includes(item.id);
    const soldOut = !gone && item.stock != null && item.stock <= 0;
    const tooMany = !gone && !soldOut && item.stock != null && item.quantity > item.stock;
    return { ...item, gone, soldOut, tooMany };
  });
  const blocked = lines.some((l) => l.gone || l.soldOut || l.tooMany);
  const subtotal = lines.filter((l) => !l.gone).reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);
  const pieces = cartItems.reduce((n, i) => n + i.quantity, 0);
  const cheapest = delivery.length ? Math.min(...delivery.map((d) => d.price)) : null;

  if (cartItems.length === 0) {
    return (
      <PageTransition>
        <div className="container" style={{ padding: '56px 0' }}>
          <div className="empty-state">
            <HiOutlineShoppingBag />
            <h3>Your cart is empty</h3>
            <p>Find something you like and it will wait for you here.</p>
            <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Start shopping</Link>
          </div>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="container">
        <header className="page-head">
          <h1>Your cart</h1>
          <p>{pieces} {pieces === 1 ? 'item' : 'items'}</p>
        </header>

        <div className="cart_layout">
          <ul className="cart_lines">
            {lines.map((item) => (
              <li key={item.id} className={`cart_line ${item.gone ? 'gone' : ''}`}>
                <Link to={`/products/${item.id}`} className="cl_img">
                  <img src={productImage(item)} alt="" onError={onImageError} />
                </Link>
                <div className="cl_info">
                  {item.brand && <span className="cl_brand">{item.brand}</span>}
                  <Link to={`/products/${item.id}`} className="cl_name">{item.name || item.title}</Link>
                  <span className="cl_unit">{formatPrice(item.price)} each</span>
                  {item.gone && <span className="badge badge-danger">No longer sold, please remove it</span>}
                  {item.soldOut && <span className="badge badge-danger">Sold out, please remove it</span>}
                  {item.tooMany && <span className="badge badge-warning">Only {item.stock} left, lower the quantity</span>}
                </div>
                <div className="cl_qty">
                  <div className="qty_sm">
                    <button type="button" onClick={() => decreaseQuantity(item.id)} disabled={item.quantity <= 1} aria-label="Less"><HiMinus /></button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => increaseQuantity(item.id)} disabled={item.gone || (item.stock != null && item.quantity >= item.stock)} aria-label="More"><HiPlus /></button>
                  </div>
                  <button type="button" className="cl_remove" onClick={() => removeFromCart(item.id)}><HiOutlineTrash /> Remove</button>
                </div>
                <strong className="cl_total">{formatPrice(Number(item.price) * item.quantity)}</strong>
              </li>
            ))}
          </ul>

          <aside className="cart_summary card">
            <h2>Order summary</h2>
            <dl>
              <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
              <div><dt>Delivery</dt><dd>{cheapest == null ? 'At checkout' : cheapest === 0 ? 'Free option at checkout' : `From ${formatPrice(cheapest)}`}</dd></div>
            </dl>
            <div className="cs_total"><span>Total</span><strong>{formatPrice(subtotal)}</strong></div>
            <small className="cs_note">Delivery is added when you choose how to receive your order.</small>
            {isAuthenticated ? (
              <button type="button" className="btn btn-block" disabled={blocked} onClick={() => navigate('/checkout')}>
                <HiOutlineLockClosed /> Go to checkout
              </button>
            ) : (
              <button type="button" className="btn btn-block" disabled={blocked}
                onClick={() => navigate('/login', { state: { from: { pathname: '/checkout' } } })}>
                Sign in to check out
              </button>
            )}
            {blocked && <small className="cs_warn">Fix the items marked in red to continue.</small>}
            <Link to="/category/all" className="cs_continue">Continue shopping</Link>
          </aside>
        </div>
      </div>
    </PageTransition>
  );
}
