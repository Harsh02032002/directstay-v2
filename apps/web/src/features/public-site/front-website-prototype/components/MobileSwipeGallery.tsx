import React, { useState, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface MobileSwipeGalleryProps {
  children: React.ReactNode;
  desktopGridClass?: string;
  cardWidthClass?: string;
  label?: string;
}
export function MobileSwipeGallery({
  children,
  desktopGridClass = 'md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-5 lg:gap-6',
  cardWidthClass = 'w-[84vw] max-w-[330px] md:w-auto md:max-w-none',
  label = 'Swipe cards →'
}: MobileSwipeGalleryProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const scrollLeftRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const items = React.Children.toArray(children);
  const total = items.length;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || total <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setActiveIndex(0);
      return;
    }
    const ratio = el.scrollLeft / maxScroll;
    const idx = Math.min(total - 1, Math.max(0, Math.round(ratio * (total - 1))));
    setActiveIndex(idx);
  };

  const scrollByCard = (dir: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.round(el.clientWidth * 0.85);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    isDraggingRef.current = true;
    startXRef.current = e.pageX - el.offsetLeft;
    scrollLeftRef.current = el.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const el = scrollRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - startXRef.current) * 1.35;
    el.scrollLeft = scrollLeftRef.current - walk;
  };

  const stopDragging = () => {
    isDraggingRef.current = false;
  };

  return (
    <div className="w-full">
      {total > 1 && (
        <div className="flex md:hidden items-center justify-between gap-2 mb-2.5 px-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1D140E]/90 border border-[color:var(--ds-accent-2,#C9A65B)]/35 px-2.5 py-1 rounded-full">
            <span>{label}</span>
            <span className="text-[#C7B9A5]">({activeIndex + 1}/{total})</span>
          </span>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollByCard(-1)}
              aria-label="Previous card"
              className="w-7 h-7 rounded-full bg-[#1D140E] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCard(1)}
              aria-label="Next card"
              className="w-7 h-7 rounded-full bg-[#1D140E] border border-[color:var(--ds-accent-2,#C9A65B)]/40 text-[color:var(--ds-accent-light,#E5C687)] flex items-center justify-center active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDragging}
        onMouseLeave={stopDragging}
        style={{ WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        className={`flex flex-nowrap overflow-x-auto snap-x snap-mandatory gap-3.5 pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:overflow-visible select-none md:select-auto cursor-grab active:cursor-grabbing md:cursor-auto items-stretch [&::-webkit-scrollbar]:hidden ${desktopGridClass}`}
      >
        {items.map((child, i) => (
          <div
            key={i}
            className={`shrink-0 snap-center h-auto flex flex-col ${cardWidthClass}`}
          >
            {child}
          </div>
        ))}
      </div>

      {total > 1 && (
        <div className="flex md:hidden items-center justify-center gap-1.5 mt-1">
          {items.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Go to card ${idx + 1}`}
              onClick={() => {
                const el = scrollRef.current;
                if (!el) return;
                const target = (el.scrollWidth - el.clientWidth) * (idx / Math.max(1, total - 1));
                el.scrollTo({ left: target, behavior: 'smooth' });
              }}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                activeIndex === idx ? 'w-5 bg-[color:var(--ds-accent-light,#E5C687)]' : 'w-1.5 bg-[color:var(--ds-accent-2,#C9A65B)]/35'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
