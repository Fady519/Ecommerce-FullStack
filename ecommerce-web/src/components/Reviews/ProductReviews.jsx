import { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../Context/AuthContext';
import { api } from '../../services/api';
import { Stars, StarInput } from './Stars';
import './Reviews.css';

const date = (value) => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const isAdmin = (user) => [...(user?.roles || []), ...(user?.Roles || [])].some((r) => r.toLowerCase() === 'admin');

/**
 * Reviews of a product. Everyone can read them; only a customer whose order with this product was delivered
 * can write one (the API checks it too), and writing again edits their review.
 */
export default function ProductReviews({ productId, onChanged }) {
  const { isAuthenticated, user } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => api.reviews.get(productId).then(setData).catch(() => setData({ average: 0, count: 0, items: [], canReview: false, myReview: null }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load(); setEditing(false); }, [productId, isAuthenticated]);

  const startEdit = () => {
    setRating(data?.myReview?.rating || 0);
    setComment(data?.myReview?.comment || '');
    setEditing(true);
  };

  const save = async (e) => {
    e.preventDefault();
    if (!rating) { toast.error('Choose a star rating first'); return; }
    setSaving(true);
    try {
      await api.reviews.write(productId, { rating, comment: comment.trim() });
      toast.success(data?.myReview ? 'Your review was updated' : 'Thanks for your review!');
      setEditing(false);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || 'Your review could not be saved');
    } finally {
      setSaving(false);
    }
  };

  const removeMine = async () => {
    if (!window.confirm('Delete your review?')) return;
    try {
      await api.reviews.deleteMine(productId);
      toast('Your review was deleted');
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || 'Could not delete the review');
    }
  };

  const removeAsAdmin = async (id) => {
    if (!window.confirm('Remove this review from the store?')) return;
    try {
      await api.admin.deleteReview(id);
      toast('Review removed');
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || 'Could not remove the review');
    }
  };

  if (!data) return null;

  return (
    <section className="section reviews" id="reviews">
      <div className="container">
        <div className="section-head">
          <div>
            <h2>Customer reviews</h2>
            <p>Only customers who received this product can review it.</p>
          </div>
        </div>

        <div className="reviews_layout">
          <aside className="reviews_summary card">
            {data.count > 0 ? (
              <>
                <strong className="rs_avg">{Number(data.average).toFixed(1)}</strong>
                <Stars value={data.average} size={20} />
                <p>{data.count} {data.count === 1 ? 'review' : 'reviews'}</p>
              </>
            ) : (
              <>
                <strong className="rs_none">No reviews yet</strong>
                <p>Bought it? Your review will be the first.</p>
              </>
            )}

            {data.canReview && !editing && (
              <button type="button" className="btn btn-block" onClick={startEdit}>
                {data.myReview ? 'Edit your review' : 'Write a review'}
              </button>
            )}
            {!isAuthenticated && (
              <p className="rs_hint"><Link to="/login">Sign in</Link> to review products you have received.</p>
            )}
            {isAuthenticated && !data.canReview && (
              <p className="rs_hint">You can review this product once an order with it has been delivered to you.</p>
            )}
          </aside>

          <div className="reviews_list">
            {editing && (
              <form className="review_form card" onSubmit={save}>
                <label>Your rating</label>
                <StarInput value={rating} onChange={setRating} />
                <label htmlFor="rv_comment">Your review <small>(optional)</small></label>
                <textarea id="rv_comment" className="input" rows="4" maxLength={1000} value={comment}
                  onChange={(e) => setComment(e.target.value)} placeholder="What did you like or not like?" />
                <div className="rf_actions">
                  <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving…' : 'Post review'}</button>
                  <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
                </div>
              </form>
            )}

            {data.items.length === 0 && !editing && <p className="rl_empty">There are no reviews for this product yet.</p>}

            {data.items.map((r) => (
              <article key={r.id} className="review">
                <header>
                  <Stars value={r.rating} />
                  <strong>{r.authorName}</strong>
                  <span className="badge badge-success">Verified purchase</span>
                  <time>{date(r.createdAt)}</time>
                </header>
                {r.comment && <p>{r.comment}</p>}
                {(r.isMine || isAdmin(user)) && (
                  <div className="review_actions">
                    {r.isMine && <button type="button" onClick={startEdit}>Edit</button>}
                    {r.isMine && <button type="button" onClick={removeMine}>Delete</button>}
                    {!r.isMine && isAdmin(user) && <button type="button" onClick={() => removeAsAdmin(r.id)}>Remove (admin)</button>}
                  </div>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
