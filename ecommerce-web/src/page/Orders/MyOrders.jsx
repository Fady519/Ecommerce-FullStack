import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { HiOutlineCube, HiOutlineTruck, HiOutlineMapPin, HiOutlinePhone, HiOutlineTag } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import { api } from '../../services/api';
import { formatPrice, onImageError, productImage } from '../../lib/store';
import './MyOrders.css';

// What each status means for the customer, and how far along the order is.
const STATUS = {
  Pending: { label: 'Order placed', tone: 'neutral', step: 1 },
  PaymentReceived: { label: 'Payment received', tone: 'info', step: 2 },
  PaymentFailed: { label: 'Payment failed', tone: 'danger', step: 1 },
  Shipped: { label: 'On its way', tone: 'warning', step: 3 },
  Delivered: { label: 'Delivered', tone: 'success', step: 4 },
  Cancelled: { label: 'Cancelled', tone: 'danger', step: 0 },
};
const STEPS = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];

const date = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [state, setState] = useState('loading');
  const [cancelling, setCancelling] = useState(null);

  const cancel = async (order) => {
    if (!window.confirm('Cancel this order? The items go back on sale and any discount code can be used again.')) return;
    setCancelling(order.id);
    try {
      const updated = await api.orders.cancel(order.id);
      setOrders((list) => list.map((o) => (o.id === order.id ? updated : o)));
      toast.success('Your order was cancelled');
    } catch (err) {
      toast.error(err?.message || 'The order could not be cancelled');
    } finally {
      setCancelling(null);
    }
  };

  useEffect(() => {
    api.orders.getAll()
      .then((data) => {
        const list = [...(data || [])].sort((a, b) => new Date(b.orderDate) - new Date(a.orderDate));
        setOrders(list);
        setState('ready');
      })
      .catch(() => setState('error'));
  }, []);

  return (
    <PageTransition>
      <div className="container">
        <header className="page-head">
          <h1>My orders</h1>
          <p>Follow your orders from checkout to your door.</p>
        </header>

        {state === 'loading' && <div className="order skeleton" style={{ height: 220, border: 'none' }} />}
        {state === 'error' && (
          <div className="empty-state"><h3>We couldn't load your orders</h3><p>Please refresh the page in a moment.</p></div>
        )}
        {state === 'ready' && orders.length === 0 && (
          <div className="empty-state">
            <HiOutlineCube />
            <h3>No orders yet</h3>
            <p>When you place an order, you can follow it here.</p>
            <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Start shopping</Link>
          </div>
        )}

        <div className="orders">
          {orders.map((order) => {
            const s = order.paymentMethod === 'Card' && order.orderStatus === 'Pending'
              ? { label: 'Awaiting payment', tone: 'warning', step: 1 }
              : STATUS[order.orderStatus] || { label: order.orderStatus, tone: 'neutral', step: 1 };
            return (
              <article key={order.id} className="order card">
                <header className="order_head">
                  <div><small>Order</small><strong className="mono">#{String(order.id).slice(0, 8).toUpperCase()}</strong></div>
                  <div><small>Placed on</small><strong>{date(order.orderDate)}</strong></div>
                  <div><small>Total</small><strong>{formatPrice(order.total)}</strong></div>
                  <span className={`badge badge-${s.tone}`}>{s.label}</span>
                </header>

                {s.step > 0 && (
                  <ol className="order_track" aria-label="Order progress">
                    {STEPS.map((label, i) => (
                      <li key={label} className={i < s.step ? 'done' : ''}>{label}</li>
                    ))}
                  </ol>
                )}

                <ul className="order_items">
                  {(order.items || []).map((item, i) => (
                    <li key={i}>
                      <img src={productImage(item)} alt="" onError={onImageError} />
                      <span className="oi_name">{item.productName}<small>{item.quantity} × {formatPrice(item.price)}</small></span>
                      <strong>{formatPrice(item.price * item.quantity)}</strong>
                    </li>
                  ))}
                </ul>

                <footer className="order_foot">
                  <span><HiOutlineTruck /> {order.deliveryMethod} delivery</span>
                  {order.address && <span><HiOutlineMapPin /> {order.address.street}, {order.address.city}</span>}
                  {order.address?.phone && <span><HiOutlinePhone /> {order.address.phone}</span>}
                  {order.discount > 0 && <span><HiOutlineTag /> {order.couponCode}: −{formatPrice(order.discount)}</span>}
                  {order.paymentMethod === 'Card' && ['Pending', 'PaymentFailed'].includes(order.orderStatus) && (
                    <Link to={`/pay/${order.id}`} className="btn btn-sm order_pay">
                      {order.orderStatus === 'PaymentFailed' ? 'Try paying again' : 'Complete payment'}
                    </Link>
                  )}
                  {['Pending', 'PaymentFailed'].includes(order.orderStatus) && (
                    <button type="button" className="order_cancel" onClick={() => cancel(order)} disabled={cancelling === order.id}>
                      {cancelling === order.id ? 'Cancelling…' : 'Cancel order'}
                    </button>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      </div>
    </PageTransition>
  );
}
