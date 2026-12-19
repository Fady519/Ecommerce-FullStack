import { useCallback, useEffect, useRef, useState } from 'react';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi2';

/**
 * A single row that scrolls sideways, with arrows on the side that still has hidden items.
 * Used for the category chips; the header has its own copy styled for the bar.
 */
export default function ScrollRow({ children, className = '', label }) {
  const rowRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    rowRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    update();
    const observer = new ResizeObserver(update);
    if (rowRef.current) observer.observe(rowRef.current);
    return () => observer.disconnect();
  }, [update, children]);

  const scroll = (dir) => rowRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });

  return (
    <div className="scroll_row_wrap">
      {edges.left && (
        <button type="button" className="scroll_row_arrow left" onClick={() => scroll(-1)} aria-label="Scroll left"><HiChevronLeft /></button>
      )}
      <div ref={rowRef} className={`scroll_row ${className}`} onScroll={update} role="list" aria-label={label}>
        {children}
      </div>
      {edges.right && (
        <button type="button" className="scroll_row_arrow right" onClick={() => scroll(1)} aria-label="Scroll right"><HiChevronRight /></button>
      )}
    </div>
  );
}
