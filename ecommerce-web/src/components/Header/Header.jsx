import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  HiOutlineHeart, HiOutlineShoppingBag, HiOutlineSun, HiOutlineMoon, HiOutlineUser,
  HiOutlineBars3, HiXMark, HiOutlineArrowRightOnRectangle, HiOutlineCube, HiOutlineShieldCheck,
  HiChevronLeft, HiChevronRight,
} from 'react-icons/hi2';
import { CartContext } from '../Context/CartContext';
import { ThemeContext } from '../Context/ThemeContext';
import { AuthContext } from '../Context/AuthContext';
import { api } from '../../services/api';
import { asList } from '../../lib/store';
import SearchBox from './SearchBox';
import Logo from './Logo';
import './Header.css';

const isAdminUser = (user) =>
  [...(user?.roles || []), ...(user?.Roles || [])].some((r) => r.toLowerCase() === 'admin');

export default function Header() {
  const { cartItems, favorites } = useContext(CartContext);
  const { isDark, toggleTheme } = useContext(ThemeContext);
  const { user, isAuthenticated, logout } = useContext(AuthContext);
  const [types, setTypes] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const catRowRef = useRef(null);
  const [catEdges, setCatEdges] = useState({ left: false, right: false });
  const location = useLocation();
  const navigate = useNavigate();

  const cartCount = cartItems.reduce((n, i) => n + (Number(i.quantity) || 1), 0);

  useEffect(() => {
    const load = () => api.products.getTypes().then((t) => setTypes(asList(t))).catch(() => setTypes([]));
    load();
    window.addEventListener('catalog-updated', load);
    return () => window.removeEventListener('catalog-updated', load);
  }, []);

  // Menus close when the page changes (adjusted while rendering, no extra effect pass).
  const [seenLocation, setSeenLocation] = useState(location);
  if (seenLocation !== location) {
    setSeenLocation(location);
    setMenuOpen(false);
    setAccountOpen(false);
  }

  // Show the arrows only on the side that still has hidden categories.
  const updateCatEdges = useCallback(() => {
    const el = catRowRef.current;
    if (!el) return;
    setCatEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    const el = catRowRef.current;
    if (!el) return undefined;
    // Fires once right away and again whenever the bar changes size.
    const observer = new ResizeObserver(updateCatEdges);
    observer.observe(el);
    return () => observer.disconnect();
  }, [types, updateCatEdges]);

  // Keep the current category in view.
  useEffect(() => {
    catRowRef.current?.querySelector('.cat_link.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [location.pathname, types]);

  const scrollCats = (direction) => catRowRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });

  useEffect(() => {
    const close = (e) => { if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  const signOut = () => { logout(); navigate('/'); };
  const firstName = (user?.displayName || '').split(' ')[0] || 'Account';
  const currentCategory = decodeURIComponent(location.pathname.startsWith('/category/') ? location.pathname.slice(10) : '');

  return (
    <header className="site_header">
      <div className="header_main">
        <div className="container header_row">
          <button type="button" className="header_icon menu_toggle" onClick={() => setMenuOpen(true)} aria-label="Open menu">
            <HiOutlineBars3 />
          </button>

          <Logo />
          <SearchBox />

          <nav className="header_actions" aria-label="Account and cart">
            <button type="button" className="header_icon" onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} title={isDark ? 'Light mode' : 'Dark mode'}>
              {isDark ? <HiOutlineSun /> : <HiOutlineMoon />}
            </button>

            <div className="account" ref={accountRef}>
              {isAuthenticated ? (
                <button type="button" className="header_icon with_label" onClick={() => setAccountOpen((v) => !v)}
                  aria-expanded={accountOpen} aria-haspopup="menu">
                  <HiOutlineUser />
                  <span className="icon_label">Hi, {firstName}</span>
                </button>
              ) : (
                <Link to="/login" className="header_icon with_label" aria-label="Sign in">
                  <HiOutlineUser />
                  <span className="icon_label">Sign in</span>
                </Link>
              )}
              {accountOpen && isAuthenticated && (
                <div className="account_menu" role="menu">
                  <div className="account_who">
                    <strong>{user?.displayName}</strong>
                    <small>{user?.email}</small>
                  </div>
                  <Link to="/orders" role="menuitem"><HiOutlineCube /> My orders</Link>
                  <Link to="/favorites" role="menuitem"><HiOutlineHeart /> Wishlist</Link>
                  {isAdminUser(user) && <Link to="/admin" role="menuitem"><HiOutlineShieldCheck /> Admin console</Link>}
                  <button type="button" role="menuitem" onClick={signOut}><HiOutlineArrowRightOnRectangle /> Sign out</button>
                </div>
              )}
            </div>

            <Link to="/favorites" className="header_icon hide_sm" aria-label={`Wishlist, ${favorites.length} items`}>
              <HiOutlineHeart />
              {favorites.length > 0 && <span className="count">{favorites.length}</span>}
            </Link>

            <Link to="/cart" className="header_icon" aria-label={`Cart, ${cartCount} items`}>
              <HiOutlineShoppingBag />
              {cartCount > 0 && <span className="count">{cartCount}</span>}
            </Link>
          </nav>
        </div>
      </div>

      <nav className="header_categories" aria-label="Categories">
        <div className="container cat_wrap">
          {catEdges.left && (
            <button type="button" className="cat_arrow left" onClick={() => scrollCats(-1)} aria-label="More categories on the left">
              <HiChevronLeft />
            </button>
          )}
          <div className="cat_row" ref={catRowRef} onScroll={updateCatEdges}>
          <NavLink to="/category/all" className={({ isActive }) => `cat_link strong ${isActive ? 'active' : ''}`}>Shop all</NavLink>
          {types.map((t) => (
            <Link key={t.id} to={`/category/${encodeURIComponent(t.name)}`}
              className={`cat_link ${currentCategory === t.name ? 'active' : ''}`}>
              {t.name}
            </Link>
          ))}
          </div>
          {catEdges.right && (
            <button type="button" className="cat_arrow right" onClick={() => scrollCats(1)} aria-label="More categories on the right">
              <HiChevronRight />
            </button>
          )}
        </div>
      </nav>

      {/* Mobile drawer */}
      <div className={`drawer_backdrop ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <aside className={`drawer ${menuOpen ? 'open' : ''}`} aria-label="Menu" aria-hidden={!menuOpen}>
        <div className="drawer_head">
          <Logo />
          <button type="button" className="header_icon" onClick={() => setMenuOpen(false)} aria-label="Close menu"><HiXMark /></button>
        </div>
        <div className="drawer_body">
          <p className="drawer_title">Shop</p>
          <Link to="/category/all">All products</Link>
          {types.map((t) => <Link key={t.id} to={`/category/${encodeURIComponent(t.name)}`}>{t.name}</Link>)}
          <p className="drawer_title">Your account</p>
          {isAuthenticated ? (
            <>
              <Link to="/orders">My orders</Link>
              <Link to="/favorites">Wishlist</Link>
              {isAdminUser(user) && <Link to="/admin">Admin console</Link>}
              <button type="button" onClick={signOut}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login">Sign in</Link>
              <Link to="/register">Create an account</Link>
            </>
          )}
          <p className="drawer_title">Help</p>
          <Link to="/about">About Velora</Link>
          <Link to="/contact">Contact us</Link>
        </div>
      </aside>
    </header>
  );
}
