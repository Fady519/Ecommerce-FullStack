import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import { AuthContext } from './AuthContext';

export const CartContext = createContext();

/** The API accepts 1-100 pieces per line. */
export const MAX_PER_LINE = 100;

const GUEST = 'guest';
const keyFor = (user) => (user?.email ? `usr_${user.email.toLowerCase().replace(/[^a-z0-9]/g, '_')}` : GUEST);

function newBasketId(key) {
  const suffix = key.replace(/[^a-zA-Z0-9]/g, '').substring(0, 8);
  return `b_${Math.random().toString(36).substring(2, 8)}_${Date.now().toString(36)}_${suffix}`;
}

function read(name, fallback) {
  try {
    const saved = localStorage.getItem(name);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function basketIdFor(key) {
  let id = localStorage.getItem(`basket_id_${key}`);
  if (!id) {
    id = newBasketId(key);
    localStorage.setItem(`basket_id_${key}`, id);
  }
  return id;
}

/** Highest quantity allowed for a line: the stock we know of, never more than the API limit. */
const limitFor = (item) =>
  Math.max(1, Math.min(MAX_PER_LINE, Number.isFinite(item?.stock) ? item.stock : MAX_PER_LINE));

/** Puts the guest's lines into the signed-in shopper's cart (quantities add up, within the limits). */
function merge(target, extra) {
  const result = [...target];
  for (const item of extra) {
    const index = result.findIndex((i) => i.id === item.id);
    if (index === -1) result.push(item);
    else {
      const merged = { ...result[index], ...item };
      merged.quantity = Math.min(limitFor(merged), result[index].quantity + item.quantity);
      result[index] = merged;
    }
  }
  return result;
}

const toBasketLine = (item) => ({ id: Number(item.id), quantity: Number(item.quantity) || 1 });

/**
 * Cart and wishlist. Guests can fill both (kept in this browser); when they sign in, the guest cart and
 * wishlist move into their account. A signed-in shopper's cart is also saved as a basket on the server,
 * which is what checkout reads (prices always come from the server, never from here).
 */
export default function CartProvider({ children }) {
  const { user } = useContext(AuthContext);
  const userKey = keyFor(user);
  const isGuest = userKey === GUEST;

  const [basketId, setBasketId] = useState(() => basketIdFor(userKey));
  const [cartItems, setCartItems] = useState(() => read(`cart_${userKey}`, []));
  const [favorites, setFavorites] = useState(() => read(`favorites_${userKey}`, []));
  const prevKeyRef = useRef(userKey);
  const savedOnServerRef = useRef(false);

  // Switching account (sign in / sign out) loads that account's cart; signing in also brings the guest cart along.
  useEffect(() => {
    const prevKey = prevKeyRef.current;
    if (prevKey === userKey) return;
    prevKeyRef.current = userKey;

    let items = read(`cart_${userKey}`, []);
    let favs = read(`favorites_${userKey}`, []);
    if (prevKey === GUEST && userKey !== GUEST) {
      items = merge(items, read(`cart_${GUEST}`, []));
      favs = [...favs, ...read(`favorites_${GUEST}`, []).filter((f) => !favs.some((x) => x.id === f.id))];
      localStorage.removeItem(`cart_${GUEST}`);
      localStorage.removeItem(`favorites_${GUEST}`);
    }
    setBasketId(basketIdFor(userKey));
    setCartItems(items);
    setFavorites(favs);
  }, [userKey]);

  const syncBasket = useCallback(async (id, items) => {
    try {
      if (items.length === 0) {
        // Nothing to delete unless this session saved the basket before.
        if (savedOnServerRef.current) await api.basket.delete(id);
      } else {
        await api.basket.update({ id, items: items.map(toBasketLine) });
        savedOnServerRef.current = true;
      }
    } catch (err) {
      console.warn('Could not save the basket on the server:', err);
    }
  }, []);

  // Save locally on every change; signed-in carts are also saved on the server (debounced).
  useEffect(() => {
    localStorage.setItem(`cart_${userKey}`, JSON.stringify(cartItems));
    if (isGuest || !basketId) return;
    const t = setTimeout(() => syncBasket(basketId, cartItems), 400);
    return () => clearTimeout(t);
  }, [cartItems, basketId, userKey, isGuest, syncBasket]);

  useEffect(() => {
    localStorage.setItem(`favorites_${userKey}`, JSON.stringify(favorites));
  }, [favorites, userKey]);

  const addToFavorite = (item) =>
    setFavorites((prev) => (prev.some((i) => i.id === item.id) ? prev : [...prev, item]));

  const removeFromFavorites = (id) => setFavorites((prev) => prev.filter((i) => i.id !== id));

  /**
   * Adds pieces of a product. Returns false (and changes nothing) when that would go over the stock.
   */
  const addToCart = (item, quantity = 1) => {
    const existing = cartItems.find((i) => i.id === item.id);
    const merged = { ...existing, ...item };
    const wanted = (existing?.quantity || 0) + quantity;
    if (wanted > limitFor(merged)) return false;

    setCartItems((prev) =>
      prev.some((i) => i.id === item.id)
        ? prev.map((i) => (i.id === item.id ? { ...i, ...item, quantity: wanted } : i))
        : [...prev, { ...item, quantity }]);
    return true;
  };

  const increaseQuantity = (id) =>
    setCartItems((prev) => prev.map((i) => (i.id === id ? { ...i, quantity: Math.min(limitFor(i), i.quantity + 1) } : i)));

  const decreaseQuantity = (id) =>
    setCartItems((prev) => prev.map((i) => (i.id === id && i.quantity > 1 ? { ...i, quantity: i.quantity - 1 } : i)));

  const removeFromCart = (id) => setCartItems((prev) => prev.filter((i) => i.id !== id));

  /** Brings prices, names and stock up to date with the catalog (used by the cart page). */
  const refreshItems = (fresh) =>
    setCartItems((prev) => prev.map((i) => {
      const p = fresh.find((f) => f.id === i.id);
      return p ? { ...i, name: p.name, title: p.name, price: p.price, stock: p.stock, pictureUrl: p.pictureUrl } : i;
    }));

  /** After an order: empty the cart and start a new basket for the next one. */
  const clearCart = async () => {
    const oldId = basketId;
    setCartItems([]);
    localStorage.removeItem(`cart_${userKey}`);
    const id = newBasketId(userKey);
    localStorage.setItem(`basket_id_${userKey}`, id);
    setBasketId(id);
    try {
      if (oldId) await api.basket.delete(oldId);
    } catch (err) {
      console.warn('Could not delete the old basket:', err);
    }
  };

  return (
    <CartContext.Provider
      value={{
        basketId,
        cartItems,
        addToCart,
        increaseQuantity,
        decreaseQuantity,
        removeFromCart,
        refreshItems,
        clearCart,
        favorites,
        addToFavorite,
        removeFromFavorites,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}
