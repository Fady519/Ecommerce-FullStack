import { useContext } from 'react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { CartContext } from '../components/Context/CartContext';
import { formatPrice, onImageError, productImage } from './store';

/** What the cart and wishlist keep about a product. */
export function toCartItem(product) {
  const image = productImage(product);
  return {
    id: product.id,
    name: product.name,
    title: product.name,
    price: product.price,
    stock: product.stock,
    pictureUrl: image,
    images: [image],
    brand: product.productBrand || product.brand || '',
  };
}

/** Add-to-cart and wishlist actions with the same messages everywhere. */
export function useShopActions(product) {
  const { cartItems, favorites, addToCart, addToFavorite, removeFromFavorites } = useContext(CartContext);
  const inCart = cartItems.find((i) => i.id === product?.id);
  const isFavorite = favorites.some((i) => i.id === product?.id);
  const soldOut = product?.stock != null && product.stock <= 0;

  const add = (quantity = 1) => {
    if (!product || soldOut) return false;
    const item = toCartItem(product);
    if (!addToCart(item, quantity)) {
      toast.error(`Sorry, only ${product.stock} of this item ${product.stock === 1 ? 'is' : 'are'} in stock.`);
      return false;
    }
    toast.success(
      <div className="toast-wrapper">
        <img className="toast-img" src={item.pictureUrl} alt="" onError={onImageError} />
        <div className="toast-content">
          <strong>{item.name}</strong>
          <small>Added to your cart · {formatPrice(item.price)}</small>
          <Link to="/cart" style={{ fontWeight: 600, fontSize: 12, textDecoration: 'underline' }}>View cart</Link>
        </div>
      </div>,
      { duration: 3000 },
    );
    return true;
  };

  const toggleFavorite = () => {
    if (!product) return;
    if (isFavorite) {
      removeFromFavorites(product.id);
      toast('Removed from your wishlist');
    } else {
      addToFavorite(toCartItem(product));
      toast.success('Saved to your wishlist');
    }
  };

  return { inCart, isFavorite, soldOut, add, toggleFavorite };
}
