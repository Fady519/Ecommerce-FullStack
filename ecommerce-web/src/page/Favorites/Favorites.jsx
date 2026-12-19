import { useContext } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineHeart } from 'react-icons/hi2';
import PageTransition from '../../components/PageTransition';
import Product from '../../components/slideProducts/Product';
import { CartContext } from '../../components/Context/CartContext';

export default function Favorites() {
  const { favorites } = useContext(CartContext);

  return (
    <PageTransition>
      <div className="container">
        <header className="page-head">
          <h1>Your wishlist</h1>
          <p>{favorites.length > 0 ? `${favorites.length} saved ${favorites.length === 1 ? 'item' : 'items'}. Prices and stock are shown as they are today.` : 'Tap the heart on any product to save it for later.'}</p>
        </header>
        {favorites.length > 0 ? (
          <div className="product-grid">
            {favorites.map((item) => <Product key={item.id} item={item} />)}
          </div>
        ) : (
          <div className="empty-state">
            <HiOutlineHeart />
            <h3>Nothing saved yet</h3>
            <p>Your favourite finds will show up here.</p>
            <Link to="/category/all" className="btn" style={{ margin: '0 auto' }}>Browse products</Link>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
