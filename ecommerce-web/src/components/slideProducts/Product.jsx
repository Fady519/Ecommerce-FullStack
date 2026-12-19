import { Link } from 'react-router-dom';
import { HiOutlineHeart, HiHeart, HiOutlineShoppingBag, HiCheck } from 'react-icons/hi2';
import { formatPrice, onImageError, productImage, stockLabel } from '../../lib/store';
import { useShopActions } from '../../lib/useShopActions';
import { Stars } from '../Reviews/Stars';
import '../Reviews/Reviews.css';
import './Product.css';

/** Product card used in every grid and shelf. */
function Product({ item }) {
  const { inCart, isFavorite, soldOut, add, toggleFavorite } = useShopActions(item);
  if (!item) return null;

  const name = item.name || item.title || 'Product';
  const brand = item.productBrand || item.brand || '';
  const stock = stockLabel(item.stock);

  const stop = (fn) => (e) => { e.preventDefault(); e.stopPropagation(); fn(); };

  return (
    <article className={`product_card ${soldOut ? 'sold_out' : ''}`}>
      <Link to={`/products/${item.id}`} className="pc_link">
        <div className="pc_media">
          <img src={productImage(item)} alt={name} loading="lazy" onError={onImageError} />
          {stock && <span className={`badge badge-${stock.tone} pc_stock`}>{stock.text}</span>}
        </div>
        <div className="pc_body">
          {brand && <span className="pc_brand">{brand}</span>}
          <h3 className="pc_name" title={name}>{name}</h3>
          {item.ratingCount > 0 && (
            <span className="pc_rating"><Stars value={item.ratingAverage} size={12} /> <small>({item.ratingCount})</small></span>
          )}
          <span className="pc_price">{formatPrice(item.price)}</span>
        </div>
      </Link>

      <button type="button" className={`pc_fav ${isFavorite ? 'on' : ''}`} onClick={stop(toggleFavorite)}
        aria-label={isFavorite ? 'Remove from wishlist' : 'Save to wishlist'} aria-pressed={isFavorite}>
        {isFavorite ? <HiHeart /> : <HiOutlineHeart />}
      </button>

      <button type="button" className={`pc_add ${inCart ? 'in_cart' : ''}`} onClick={stop(() => add(1))} disabled={soldOut}
        aria-label={soldOut ? 'Out of stock' : `Add ${name} to cart`}>
        {inCart ? <><HiCheck /> In cart ({inCart.quantity})</> : soldOut ? 'Out of stock' : <><HiOutlineShoppingBag /> Add to cart</>}
      </button>
    </article>
  );
}

export default Product;
