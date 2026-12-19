import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import { HiArrowRight, HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import Product from './Product';
import './Shelf.css';

/** A titled row of product cards that scrolls sideways. */
export default function SlideProducts({ data, title, subtitle, link, linkLabel = 'Shop all' }) {
  const swiperRef = useRef(null);
  if (!data?.length) return null;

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
            <button type="button" className="icon-btn" onClick={() => swiperRef.current?.slidePrev()} aria-label="Previous">
              <HiChevronLeft />
            </button>
            <button type="button" className="icon-btn" onClick={() => swiperRef.current?.slideNext()} aria-label="Next">
              <HiChevronRight />
            </button>
          </div>
        </div>

        <Swiper
          onSwiper={(s) => { swiperRef.current = s; }}
          slidesPerView={2}
          spaceBetween={12}
          breakpoints={{ 640: { slidesPerView: 3, spaceBetween: 18 }, 960: { slidesPerView: 4, spaceBetween: 20 }, 1200: { slidesPerView: 5, spaceBetween: 22 } }}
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
