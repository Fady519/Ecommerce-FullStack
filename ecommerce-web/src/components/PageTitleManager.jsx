import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { STORE } from '../lib/store';

const titles = {
  '/': `${STORE.name} | ${STORE.tagline}`,
  '/login': 'Sign in',
  '/register': 'Create an account',
  '/search': 'Search',
  '/about': 'About us',
  '/contact': 'Contact us',
  '/cart': 'Your cart',
  '/checkout': 'Checkout',
  '/orders': 'My orders',
  '/favorites': 'Wishlist',
  '/admin': 'Admin console',
};

/** Page titles; product pages set their own title once the product has loaded. */
export default function PageTitleManager() {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/products/')) return;
    let title = titles[path];
    if (path.startsWith('/category/')) {
      const name = decodeURIComponent(path.slice('/category/'.length));
      title = name === 'all' ? 'All products' : name;
    }
    if (title) document.title = path === '/' ? title : `${title} | ${STORE.name}`;
  }, [location]);

  return null;
}
