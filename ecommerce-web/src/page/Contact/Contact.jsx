import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import emailjs from '@emailjs/browser';
import PageTransition from '../../components/PageTransition';
import { api } from '../../services/api';
import { asList, formatPrice } from '../../lib/store';
import './Contact.css';

const EMPTY = { name: '', email: '', message: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [delivery, setDelivery] = useState([]);

  useEffect(() => {
    api.orders.getDeliveryMethods().then((d) => setDelivery(asList(d))).catch(() => {});
  }, []);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: null });
  };

  const submit = async (e) => {
    e.preventDefault();
    const x = {};
    if (!form.name.trim()) x.name = 'Please tell us your name';
    if (!/\S+@\S+\.\S+/.test(form.email)) x.email = 'Please enter a valid email so we can reply';
    if (form.message.trim().length < 10) x.message = 'Please write a little more (at least 10 characters)';
    setErrors(x);
    if (Object.keys(x).length) return;

    setSending(true);
    try {
      await emailjs.send('service_8f3px09', 'template_tgmu5da', form, 'zT_B3bOgxKo2IqQdk');
      toast.success('Thanks! Your message is on its way.');
      setForm(EMPTY);
    } catch {
      toast.error('Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const paid = delivery.filter((d) => Number(d.price) > 0);
  const cheapest = paid.length ? Math.min(...paid.map((d) => Number(d.price))) : null;

  const faqs = [
    {
      q: 'How long does delivery take?',
      a: delivery.length
        ? `${delivery.map((d) => `${d.shortName}: ${d.deliveryTime}`).join(' · ')}. You choose the option at checkout.`
        : 'You choose the delivery speed at checkout.',
    },
    {
      q: 'How much is delivery?',
      a: cheapest != null
        ? `Paid options start from ${formatPrice(cheapest)}${delivery.some((d) => Number(d.price) === 0) ? ', and there is a free option if you can wait a little longer' : ''}.`
        : 'The cost depends on the option you choose at checkout.',
    },
    { q: 'How can I pay?', a: 'Cash on delivery, or by credit or debit card through Stripe.' },
    { q: 'Where is my order?', a: <>Sign in and open <Link to="/orders">My orders</Link>. Every order shows its current status.</> },
  ];

  return (
    <PageTransition>
      <div className="container">
        <header className="page-head">
          <h1>Contact us</h1>
          <p>Questions about an order or a product? Send us a message and we will reply by email.</p>
        </header>

        <div className="contact_layout">
          <form className="contact_form card" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="c_name">Your name</label>
              <input id="c_name" name="name" className="input" value={form.name} onChange={change} autoComplete="name" />
              {errors.name && <small className="co_err">{errors.name}</small>}
            </div>
            <div className="field">
              <label htmlFor="c_email">Email</label>
              <input id="c_email" name="email" type="email" className="input" value={form.email} onChange={change} autoComplete="email" />
              {errors.email && <small className="co_err">{errors.email}</small>}
            </div>
            <div className="field">
              <label htmlFor="c_msg">Message</label>
              <textarea id="c_msg" name="message" rows="6" className="input" value={form.message} onChange={change}
                placeholder="If it's about an order, please include the order number (e.g. #3F2A9C1B)." />
              {errors.message && <small className="co_err">{errors.message}</small>}
            </div>
            <button type="submit" className="btn" disabled={sending}>{sending ? 'Sending…' : 'Send message'}</button>
          </form>

          <section className="faq">
            <h2>Quick answers</h2>
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </section>
        </div>
      </div>
    </PageTransition>
  );
}
