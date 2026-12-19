import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiArrowRight } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import { api } from '../../services/api';
import { asList, formatPrice, STORE } from '../../lib/store';
import './AboutPage.css';

const STEPS = [
  { title: 'Pick what you like', text: 'Browse by category or brand, or search by name. Every product shows its real stock, so you know what is available.' },
  { title: 'Check out in a minute', text: 'Enter your address, choose how fast you want it and pay by card or cash on delivery.' },
  { title: 'Follow your order', text: 'My orders shows every step, from placed to delivered.' },
];

export default function About() {
  const [stats, setStats] = useState(null);
  const [delivery, setDelivery] = useState([]);

  useEffect(() => {
    api.products.getStats().then(setStats).catch(() => {});
    api.orders.getDeliveryMethods().then((d) => setDelivery(asList(d))).catch(() => {});
  }, []);

  return (
    <PageTransition>
      <div className="container about">
        <header className="about_head">
          <span className="eyebrow">About {STORE.name}</span>
          <h1 className="display">A small store with a careful edit.</h1>
          <p>
            {STORE.name} brings together the things people use every day: phones and laptops, fragrance and skincare,
            shoes, bags and watches, and pieces for the home. We keep the range focused, show honest stock levels and
            make paying and delivery simple, wherever you are in Egypt.
          </p>
        </header>

        <dl className="about_stats">
          <div><dd>{stats ? stats.products : '–'}</dd><dt>products in the store</dt></div>
          <div><dd>{stats ? stats.categories : '–'}</dd><dt>categories</dt></div>
          <div><dd>{stats ? stats.brands : '–'}</dd><dt>brands</dt></div>
          <div><dd>{delivery.length || '–'}</dd><dt>delivery options</dt></div>
        </dl>

        <section className="about_steps">
          <h2>How ordering works</h2>
          <ol>
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="about_num">{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {delivery.length > 0 && (
          <section className="about_delivery">
            <h2>Delivery</h2>
            <table>
              <thead><tr><th>Option</th><th>Takes</th><th>Cost</th></tr></thead>
              <tbody>
                {delivery.map((d) => (
                  <tr key={d.id}>
                    <td><strong>{d.shortName}</strong><small>{d.description}</small></td>
                    <td>{d.deliveryTime}</td>
                    <td>{Number(d.price) === 0 ? 'Free' : formatPrice(d.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        <div className="about_cta card">
          <div>
            <h2>Ready to look around?</h2>
            <p>Start with the newest arrivals or jump into a category.</p>
          </div>
          <Link to="/category/all?sort=Newest" className="btn">Shop new arrivals <HiArrowRight /></Link>
        </div>
      </div>
    </PageTransition>
  );
}
