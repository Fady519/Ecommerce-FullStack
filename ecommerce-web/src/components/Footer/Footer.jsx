import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineTruck, HiOutlineBanknotes, HiOutlineCreditCard, HiOutlineMapPin } from 'react-icons/hi2';
import { api } from '../../services/api';
import { asList, formatPrice, STORE } from '../../lib/store';
import Logo from '../Header/Logo';
import './Footer.css';

export default function Footer() {
  const [types, setTypes] = useState([]);
  const [delivery, setDelivery] = useState([]);

  useEffect(() => {
    api.products.getTypes().then((t) => setTypes(asList(t).slice(0, 6))).catch(() => {});
    api.orders.getDeliveryMethods().then((d) => setDelivery(asList(d))).catch(() => {});
  }, []);

  const paid = delivery.filter((d) => d.price > 0).map((d) => d.price);
  const cheapest = paid.length ? Math.min(...paid) : null;
  const hasFree = delivery.some((d) => d.price === 0);

  return (
    <footer className="site_footer">
      <div className="container">
        <ul className="footer_perks">
          <li>
            <HiOutlineTruck />
            <div>
              <strong>Delivery across Egypt</strong>
              <span>{cheapest != null ? `From ${formatPrice(cheapest)}${hasFree ? ', or free if you can wait' : ''}` : 'Several delivery speeds'}</span>
            </div>
          </li>
          <li>
            <HiOutlineBanknotes />
            <div><strong>Cash on delivery</strong><span>Pay when your order arrives</span></div>
          </li>
          <li>
            <HiOutlineCreditCard />
            <div><strong>Card payments</strong><span>Processed securely by Stripe</span></div>
          </li>
          <li>
            <HiOutlineMapPin />
            <div><strong>Track every order</strong><span>See its status in My orders</span></div>
          </li>
        </ul>

        <div className="footer_grid">
          <div className="footer_brand">
            <Logo />
            <p>{STORE.tagline}. Phones, laptops, fashion, beauty and home essentials, delivered to your door.</p>
          </div>

          <div>
            <h4>Shop</h4>
            <Link to="/category/all">All products</Link>
            {types.map((t) => <Link key={t.id} to={`/category/${encodeURIComponent(t.name)}`}>{t.name}</Link>)}
          </div>

          <div>
            <h4>Your account</h4>
            <Link to="/orders">My orders</Link>
            <Link to="/favorites">Wishlist</Link>
            <Link to="/cart">Cart</Link>
          </div>

          <div>
            <h4>Velora</h4>
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact</Link>
          </div>
        </div>

        <div className="footer_bottom">
          <span>© {new Date().getFullYear()} {STORE.name} · {STORE.city}</span>
          <span>Prices in Egyptian pounds (EGP)</span>
        </div>
      </div>
    </footer>
  );
}
