import { useContext, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { HiCheckCircle, HiOutlineInformationCircle, HiOutlineLockClosed } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import { ThemeContext } from '../../components/Context/ThemeContext';
import { api } from '../../services/api';
import { formatPrice } from '../../lib/store';
import './PayOrder.css';

// Stripe.js is loaded once, for the publishable key the API gives us.
let stripePromise = null;
const getStripe = (key) => {
  if (!stripePromise) stripePromise = loadStripe(key);
  return stripePromise;
};

/**
 * Pays a card order with Stripe's own card form (Payment Element): the card number goes from the browser
 * straight to Stripe and never touches our servers. Afterwards the API asks Stripe how it went before
 * marking the order paid, so the browser's word is never enough.
 */
export default function PayOrder() {
  const { orderId } = useParams();
  const { isDark } = useContext(ThemeContext);
  const [state, setState] = useState({ step: 'loading' });

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.payment.getConfig(), api.payment.getOrderPayment(orderId)])
      .then(([config, payment]) => {
        if (cancelled) return;
        if (payment.status === 'succeeded') setState({ step: 'paid', amount: payment.amount });
        else if (payment.status === 'cancelled') setState({ step: 'error', message: 'This order was cancelled.' });
        else if (!config.publishableKey) setState({ step: 'error', message: 'Card payments are not available right now. You can cancel this order from My orders and order again with cash on delivery.' });
        else setState({ step: 'pay', config, payment });
      })
      .catch((err) => { if (!cancelled) setState({ step: 'error', message: err?.message || 'We could not load this payment.' }); });
    return () => { cancelled = true; };
  }, [orderId]);

  const appearance = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => css.getPropertyValue(name).trim();
    return {
      theme: isDark ? 'night' : 'stripe',
      variables: {
        colorPrimary: v('--primary'),
        colorBackground: v('--surface'),
        colorText: v('--text'),
        colorDanger: v('--danger'),
        borderRadius: '8px',
        fontFamily: 'Inter, system-ui, sans-serif',
      },
    };
  }, [isDark]);

  return (
    <PageTransition>
      <div className="container pay_page">
        {state.step === 'loading' && <div className="pay_card card skeleton" style={{ height: 360, border: 'none' }} />}

        {state.step === 'error' && (
          <div className="empty-state">
            <h3>Payment unavailable</h3>
            <p>{state.message}</p>
            <Link to="/orders" className="btn" style={{ margin: '0 auto' }}>Go to my orders</Link>
          </div>
        )}

        {state.step === 'paid' && <Paid amount={state.amount} orderId={orderId} />}

        {state.step === 'pay' && (
          <div className="pay_card card">
            <header className="pay_head">
              <h1>Pay for your order</h1>
              <p>Order <span className="mono">#{orderId.slice(0, 8).toUpperCase()}</span> · <strong>{formatPrice(state.payment.amount)}</strong></p>
            </header>

            {state.config.testMode && (
              <p className="pay_test">
                <HiOutlineInformationCircle />
                <span>Test mode: no real money moves. Use card <strong className="mono">4242 4242 4242 4242</strong>, any future date and any 3-digit CVC.</span>
              </p>
            )}

            <Elements stripe={getStripe(state.config.publishableKey)} options={{ clientSecret: state.payment.clientSecret, appearance }}>
              <CardForm orderId={orderId} amount={state.payment.amount} onPaid={() => setState({ step: 'paid', amount: state.payment.amount })} />
            </Elements>
          </div>
        )}
      </div>
    </PageTransition>
  );
}

function CardForm({ orderId, amount, onPaid }) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState('');

  const pay = async (e) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setPaying(true);
    setError('');
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/pay/${orderId}` },
      redirect: 'if_required',
    });
    if (stripeError) {
      setError(stripeError.message || 'The payment did not go through.');
      setPaying(false);
      api.payment.confirm(orderId).catch(() => {});   // records the failed attempt on the order
      return;
    }
    try {
      const order = await api.payment.confirm(orderId);
      if (order.orderStatus === 'PaymentReceived') onPaid();
      else setError('The payment is still being processed. Check My orders in a minute.');
    } catch {
      setError('Paid, but we could not update the order yet. Check My orders in a minute.');
    } finally {
      setPaying(false);
    }
  };

  return (
    <form onSubmit={pay} className="pay_form">
      <PaymentElement options={{ layout: 'tabs' }} />
      {error && <p className="pay_error" role="alert">{error}</p>}
      <button type="submit" className="btn btn-block pay_btn" disabled={!stripe || paying}>
        <HiOutlineLockClosed /> {paying ? 'Paying…' : `Pay ${formatPrice(amount)}`}
      </button>
      <p className="pay_note">Card details go straight to Stripe and are never stored by Velora.</p>
    </form>
  );
}

function Paid({ amount, orderId }) {
  return (
    <div className="placed card pay_card">
      <HiCheckCircle className="placed_icon" />
      <h1>Payment received</h1>
      <p>Thank you! {formatPrice(amount)} was paid for order <span className="mono">#{orderId.slice(0, 8).toUpperCase()}</span>. We'll let you know when it ships.</p>
      <div className="placed_actions">
        <Link to="/orders" className="btn">Track my order</Link>
        <Link to="/category/all" className="btn btn-ghost">Keep shopping</Link>
      </div>
    </div>
  );
}
