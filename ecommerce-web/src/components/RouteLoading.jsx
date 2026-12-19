export default function RouteLoading() {
  return (
    <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }} aria-busy="true" aria-label="Loading">
      <div style={{
        width: 36, height: 36, borderRadius: '50%',
        border: '3px solid var(--surface-3)', borderTopColor: 'var(--text)',
        animation: 'spin .75s linear infinite',
      }} />
      <style>{'@keyframes spin { to { transform: rotate(360deg); } }'}</style>
    </div>
  );
}
