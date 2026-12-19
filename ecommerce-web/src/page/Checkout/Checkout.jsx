import { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HiCheckCircle, HiOutlineBanknotes, HiOutlineCreditCard, HiOutlineLockClosed, HiOutlineInformationCircle, HiOutlineTag, HiXMark } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import { CartContext } from '../../components/Context/CartContext';
import { AuthContext } from '../../components/Context/AuthContext';
import { api } from '../../services/api';
import { formatPrice, onImageError, productImage } from '../../lib/store';
import './Checkout.css';

const GOVERNORATES = ['Cairo', 'Giza', 'Alexandria', 'Qalyubia', 'Sharqia', 'Dakahlia', 'Gharbia', 'Monufia', 'Beheira',
  'Kafr El Sheikh', 'Damietta', 'Port Said', 'Ismailia', 'Suez', 'Faiyum', 'Beni Suef', 'Minya', 'Asyut', 'Sohag',
  'Qena', 'Luxor', 'Aswan', 'Red Sea', 'Matrouh', 'New Valley', 'North Sinai', 'South Sinai'];

// 010 / 011 / 012 / 015 + 8 digits, optionally written with +20 (the API checks the same rule).
const EGYPT_MOBILE = /^(\+20|0)1[0125][0-9]{8}$/;
const cleanPhone = (value) => value.replace(/[\s-]/g, '');

export default function Checkout() {
  const navigate = useNavigate();
  const { cartItems, basketId, clearCart } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const [nameFirst, ...nameRest] = (user?.displayName || '').trim().split(/\s+/);

  const [deliveryMethods, setDeliveryMethods] = useState([]);
  const [deliveryId, setDeliveryId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CashOnDelivery');
  const [address, setAddress] = useState({
    firstName: nameFirst || '', lastName: nameRest.join(' '), street: '', city: 'Cairo', country: 'Egypt', phone: '',
  });
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null);       // { code, description, discount }
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [cardReady, setCardReady] = useState(false);

  useEffect(() => {
    api.orders.getDeliveryMethods()
      .then((methods) => {
        const list = methods || [];
        setDeliveryMethods(list);
        const standard = list.find((m) => m.shortName === 'Standard') || list[0];
        if (standard) setDeliveryId(standard.id);
      })
      .catch(() => toast.error('Could not load the delivery options. Please refresh the page.'));

    // Card payments need Stripe's publishable key on the server.
    api.payment.getConfig().then((c) => setCardReady(Boolean(c?.publishableKey))).catch(() => setCardReady(false));

    // Pre-fill with the address saved from the last order (404 = none saved yet).
    api.account.getAddress()
      .then((saved) => {
        if (!saved?.street) return;
        setAddress((a) => ({
          ...a,
          firstName: saved.firstName || a.firstName,
          lastName: saved.lastName || a.lastName,
          street: saved.street,
          city: GOVERNORATES.includes(saved.city) ? saved.city : a.city,
          phone: saved.phone || '',
        }));
      })
      .catch(() => {});
  }, []);

  const delivery = deliveryMethods.find((m) => m.id === deliveryId);
  const subtotal = cartItems.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const total = subtotal - discount + (delivery ? Number(delivery.price) : 0);

  // The cart changed after the code was applied: check it again against the new subtotal.
  useEffect(() => {
    if (!coupon) return;
    api.coupons.preview(coupon.code, subtotal)
      .then((p) => setCoupon(p))
      .catch((err) => { setCoupon(null); setCouponError(err?.message || 'This code no longer applies.'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const applyCoupon = async (e) => {
    e?.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setCheckingCoupon(true);
    setCouponError('');
    try {
      const preview = await api.coupons.preview(code, subtotal);
      setCoupon(preview);
      setCouponInput('');
      toast.success(`${preview.code} applied: you save ${formatPrice(preview.discount)}`);
    } catch (err) {
      setCoupon(null);
      setCouponError(err?.status === 429 ? 'Too many tries. Please wait a minute.' : (err?.message || 'This code is not valid.'));
    } finally {
      setCheckingCoupon(false);
    }
  };

  const change = (e) => {
    const { name, value } = e.target;
    setAddress((a) => ({ ...a, [name]: value }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: null }));
  };

  const validate = () => {
    const e = {};
    if (address.firstName.trim().length < 2) e.firstName = 'Please enter your first name';
    if (address.lastName.trim().length < 2) e.lastName = 'Please enter your last name';
    if (address.street.trim().length < 5) e.street = 'Please enter your street, building and apartment';
    if (!EGYPT_MOBILE.test(cleanPhone(address.phone))) e.phone = 'Enter an Egyptian mobile number, e.g. 01012345678';
    if (!address.city) e.city = 'Please choose your governorate';
    if (!delivery) e.delivery = 'Please choose a delivery option';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const placeOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) { navigate('/cart'); return; }
    if (!validate()) { toast.error('Please check the highlighted fields'); return; }

    setSubmitting(true);
    try {
      // The server reads the basket (with its own prices), so save it with the chosen delivery first.
      await api.basket.update({
        id: basketId,
        deliveryMethodId: delivery.id,
        items: cartItems.map((i) => ({ id: Number(i.id), quantity: Number(i.quantity) || 1 })),
      });
      if (paymentMethod === 'Card') await api.payment.createOrUpdateIntent(basketId, coupon?.code);

      const addressDTO = {
        firstName: address.firstName.trim(),
        lastName: address.lastName.trim(),
        street: address.street.trim(),
        city: address.city,
        country: address.country,
        phone: cleanPhone(address.phone),
      };
      const order = await api.orders.create({
        basketId,
        deliveryMethodId: delivery.id,
        addressDTO,
        paymentMethod,
        couponCode: coupon?.code,
      });
      // Remember the address for next time (not important enough to bother the customer if it fails).
      api.account.saveAddress(addressDTO).catch(() => {});
      await clearCart();
      if (paymentMethod === 'Card') {
        navigate(`/pay/${order.id}`, { replace: true });   // the order is reserved; now pay it
        return;
      }
      setPlaced({ order, paymentMethod });
      window.scrollTo(0, 0);
    } catch (err) {
      toast.error(err?.message || 'We could not place your order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (placed) {
    const { order } = placed;
    return (
      <PageTransition>
        <div className="container">
          <div className="placed card">
            <HiCheckCircle className="placed_icon" />
            <h1>Thank you, your order is in!</h1>
            <p>
              {placed.paymentMethod === 'Card'
                ? 'Your order is reserved and waiting for the card payment to be confirmed.'
                : 'Please have the amount ready when your order arrives. We will update the status as it moves.'}
            </p>
            <dl>
              <div><dt>Order number</dt><dd className="mono">#{String(order.id).slice(0, 8).toUpperCase()}</dd></div>
              <div><dt>Delivery</dt><dd>{order.deliveryMethod}</dd></div>
              <div><dt>Phone</dt><dd>{order.address?.phone}</dd></div>
              {order.discount > 0 && <div><dt>Discount ({order.couponCode})</dt><dd>−{formatPrice(order.discount)}</dd></div>}
              <div><dt>Ship to</dt><dd>{order.address?.street}, {order.address?.city}</dd></div>
              <div><dt>Total</dt><dd><strong>{formatPrice(order.total)}</strong></dd></div>
            </dl>
            <div className="placed_actions">
              <Link to="/orders" className="btn">Track my order</Link>
              <Link to="/category/all" className="btn btn-ghost">Keep shopping</Link>
            </div>
          </div>
        </div>
      </PageTransition>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div className="container" style={{ padding: '56px 0' }}>
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p>Add something to your cart before checking out.</p>
          <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Browse products</Link>
        </div>
      </div>
    );
  }

  return (
    <PageTransition>
      <div className="container">
        <header className="page-head">
          <h1>Checkout</h1>
          <p>Where should we send it, and how would you like to pay?</p>
        </header>

        <form className="co_layout" onSubmit={placeOrder} noValidate>
          <div className="co_steps">
            <section className="co_step card">
              <h2><span>1</span> Delivery address</h2>
              <div className="co_fields">
                <div className="field">
                  <label htmlFor="firstName">First name</label>
                  <input id="firstName" name="firstName" className={`input ${errors.firstName ? 'bad' : ''}`} value={address.firstName} onChange={change} autoComplete="given-name" />
                  {errors.firstName && <small className="co_err">{errors.firstName}</small>}
                </div>
                <div className="field">
                  <label htmlFor="lastName">Last name</label>
                  <input id="lastName" name="lastName" className={`input ${errors.lastName ? 'bad' : ''}`} value={address.lastName} onChange={change} autoComplete="family-name" />
                  {errors.lastName && <small className="co_err">{errors.lastName}</small>}
                </div>
                <div className="field wide">
                  <label htmlFor="street">Street address</label>
                  <input id="street" name="street" className={`input ${errors.street ? 'bad' : ''}`} value={address.street} onChange={change}
                    placeholder="e.g. 12 Abbas El Akkad St, building 4, apartment 9" autoComplete="street-address" />
                  {errors.street && <small className="co_err">{errors.street}</small>}
                </div>
                <div className="field">
                  <label htmlFor="phone">Mobile number</label>
                  <input id="phone" name="phone" type="tel" inputMode="tel" className={`input ${errors.phone ? 'bad' : ''}`} value={address.phone}
                    onChange={change} placeholder="01012345678" autoComplete="tel" />
                  {errors.phone ? <small className="co_err">{errors.phone}</small> : <small className="co_help">The courier calls this number before delivery.</small>}
                </div>
                <div className="field">
                  <label htmlFor="city">Governorate</label>
                  <select id="city" name="city" className="select" value={address.city} onChange={change}>
                    {GOVERNORATES.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="country">Country</label>
                  <input id="country" className="input" value="Egypt" readOnly />
                </div>
              </div>
            </section>

            <section className="co_step card">
              <h2><span>2</span> Delivery option</h2>
              <div className="co_options">
                {deliveryMethods.map((m) => (
                  <label key={m.id} className={`co_option ${deliveryId === m.id ? 'on' : ''}`}>
                    <input type="radio" name="delivery" checked={deliveryId === m.id} onChange={() => setDeliveryId(m.id)} />
                    <span className="co_opt_main">
                      <strong>{m.shortName}</strong>
                      <small>{m.description} · {m.deliveryTime}</small>
                    </span>
                    <span className="co_opt_price">{Number(m.price) === 0 ? 'Free' : formatPrice(m.price)}</span>
                  </label>
                ))}
                {deliveryMethods.length === 0 && <p>Loading delivery options…</p>}
              </div>
              {errors.delivery && <small className="co_err">{errors.delivery}</small>}
            </section>

            <section className="co_step card">
              <h2><span>3</span> Payment</h2>
              <div className="co_options">
                <label className={`co_option ${paymentMethod === 'CashOnDelivery' ? 'on' : ''}`}>
                  <input type="radio" name="payment" checked={paymentMethod === 'CashOnDelivery'} onChange={() => setPaymentMethod('CashOnDelivery')} />
                  <HiOutlineBanknotes className="co_opt_icon" />
                  <span className="co_opt_main"><strong>Cash on delivery</strong><small>Pay the courier when your order arrives</small></span>
                </label>
                <label className={`co_option ${paymentMethod === 'Card' ? 'on' : ''} ${cardReady ? '' : 'off'}`}>
                  <input type="radio" name="payment" checked={paymentMethod === 'Card'} onChange={() => setPaymentMethod('Card')} disabled={!cardReady} />
                  <HiOutlineCreditCard className="co_opt_icon" />
                  <span className="co_opt_main">
                    <strong>Credit or debit card</strong>
                    <small>{cardReady ? 'Pay securely on the next step (Stripe)' : 'Not available right now'}</small>
                  </span>
                </label>
              </div>
              {paymentMethod === 'Card' && (
                <p className="co_note">
                  <HiOutlineInformationCircle />
                  You'll enter your card on the next step. Payments run in Stripe test mode, so no real money moves.
                </p>
              )}
            </section>
          </div>

          <aside className="co_summary card">
            <h2>Your order</h2>
            <ul className="co_items">
              {cartItems.map((i) => (
                <li key={i.id}>
                  <span className="co_thumb">
                    <img src={productImage(i)} alt="" onError={onImageError} />
                    <em>{i.quantity}</em>
                  </span>
                  <span className="co_item_name">{i.name || i.title}</span>
                  <span>{formatPrice(Number(i.price) * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="co_coupon">
              {coupon ? (
                <div className="co_coupon_on">
                  <HiOutlineTag />
                  <span><strong>{coupon.code}</strong>{coupon.description ? ` · ${coupon.description}` : ''}</span>
                  <button type="button" onClick={() => setCoupon(null)} aria-label="Remove the code"><HiXMark /></button>
                </div>
              ) : (
                <div className="co_coupon_form">
                  <input className="input" placeholder="Discount code" value={couponInput} aria-label="Discount code"
                    onChange={(e) => { setCouponInput(e.target.value); setCouponError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') applyCoupon(e); }} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={applyCoupon} disabled={checkingCoupon || !couponInput.trim()}>
                    {checkingCoupon ? 'Checking…' : 'Apply'}
                  </button>
                </div>
              )}
              {couponError && <small className="co_err">{couponError}</small>}
            </div>
            <dl>
              <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
              {discount > 0 && <div className="co_discount"><dt>Discount</dt><dd>−{formatPrice(discount)}</dd></div>}
              <div><dt>Delivery</dt><dd>{delivery ? (Number(delivery.price) === 0 ? 'Free' : formatPrice(delivery.price)) : '–'}</dd></div>
            </dl>
            <div className="cs_total"><span>Total</span><strong>{formatPrice(total)}</strong></div>
            <button type="submit" className="btn btn-block co_submit" disabled={submitting}>
              <HiOutlineLockClosed /> {submitting ? 'Placing your order…' : paymentMethod === 'Card' ? `Continue to payment · ${formatPrice(total)}` : `Place order · ${formatPrice(total)}`}
            </button>
            <Link to="/cart" className="cs_continue">Back to cart</Link>
          </aside>
        </form>
      </div>
    </PageTransition>
  );
}
