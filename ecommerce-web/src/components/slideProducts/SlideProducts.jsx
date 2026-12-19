import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { FreeMode, Mousewheel } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/free-mode';
import { HiArrowRight, HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import Product from './Product';
import './Shelf.css';

/**
 * A titled row of product cards that scrolls sideways: arrows, drag, swipe,
 * or a horizontal trackpad / shift + mouse-wheel scroll.
 */
export default function SlideProducts({ data, title, subtitle, link, linkLabel = 'Shop all' }) {
  const swiperRef = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  if (!data?.length) return null;

  const update = (s) => setEdges({ start: s.isBeginning, end: s.isEnd });

  return (
    <section className="section shelf">
      <div className="container">
        <div className="section-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="shelf_actions">
            {link && <Link to={link} className="link-arrow">{linkLabel} <HiArrowRight /></Link>}
            <button type="button" className="icon-btn" onClick={() => swiperRef.current?.slidePrev()} disabled={edges.start} aria-label="Previous products">
              <HiChevronLeft />
            </button>
            <button type="button" className="icon-btn" onClick={() => swiperRef.current?.slideNext()} disabled={edges.end} aria-label="Next products">
              <HiChevronRight />
            </button>
          </div>
        </div>

        <Swiper
          modules={[FreeMode, Mousewheel]}
          onSwiper={(s) => { swiperRef.current = s; update(s); }}
          onSlideChange={update}
          onProgress={update}
          onResize={update}
          freeMode={{ enabled: true, sticky: false, momentumRatio: 0.6 }}
          mousewheel={{ forceToAxis: true }}
          grabCursor
          slidesPerView={2.15}
          spaceBetween={12}
          slidesPerGroup={1}
          breakpoints={{
            640: { slidesPerView: 3.2, spaceBetween: 18, slidesPerGroup: 3 },
            960: { slidesPerView: 4, spaceBetween: 20, slidesPerGroup: 4 },
            1200: { slidesPerView: 5, spaceBetween: 22, slidesPerGroup: 5 },
          }}
          className="shelf_swiper"
        >
          {data.map((item) => (
            <SwiperSlide key={item.id}><Product item={item} /></SwiperSlide>
          ))}
        </Swiper>
      </div>
    </section>
  );
}
