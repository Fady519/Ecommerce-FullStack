/** Placeholder cards while products load. */
export function ProductCardSkeleton() {
  return (
    <div className="product_card" aria-hidden="true">
      <div className="pc_media skeleton" />
      <div className="pc_body">
        <span className="skeleton" style={{ width: '40%', height: 10, borderRadius: 4 }} />
        <span className="skeleton" style={{ width: '90%', height: 14, borderRadius: 4, marginTop: 6 }} />
        <span className="skeleton" style={{ width: '35%', height: 16, borderRadius: 4, marginTop: 10 }} />
      </div>
      <div className="pc_add skeleton" style={{ border: 'none' }} />
    </div>
  );
}

export default function SlideProductLoading({ count = 5 }) {
  return (
    <div className="product-grid">
      {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}
