import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { STORE } from '../../lib/store';

export default function NotFound() {
  useEffect(() => {
    document.title = `Page not found | ${STORE.name}`;
  }, []);

  return (
    <div className="container" style={{ padding: '80px 0' }}>
      <div className="empty-state">
        <p className="display" style={{ fontSize: 72, color: 'var(--text)', margin: '0 auto 4px', lineHeight: 1 }}>404</p>
        <h3>We can't find that page</h3>
        <p>The link may be old or mistyped. Let's get you back to shopping.</p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/" className="btn">Back to home</Link>
          <Link to="/category/all" className="btn btn-ghost">Browse products</Link>
        </div>
      </div>
    </div>
  );
}
