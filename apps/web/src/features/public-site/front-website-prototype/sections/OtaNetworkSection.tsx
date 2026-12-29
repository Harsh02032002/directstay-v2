import React from 'react';
import { RefreshCw, ShieldCheck, Zap } from 'lucide-react';
import { useFrontWebsitePrototype } from '../context';

// Names only (no logos): the booking sites the DirectStay channel manager keeps in sync.
const ROW_ONE = ['Booking.com', 'MakeMyTrip', 'Goibibo', 'Agoda', 'Expedia', 'Airbnb', 'Cleartrip', 'Yatra', 'EaseMyTrip', 'Trip.com', 'Hotels.com', 'Hostelworld'];
const ROW_TWO = ['Google Hotels', 'Trivago', 'TripAdvisor', 'Ixigo', 'Paytm Travel', 'HappyEasyGo', 'Travelguru', 'Via.com', 'Akbar Travels', 'Despegar', 'Hotelbeds', 'Traveloka'];

const Chip: React.FC<{ name: string }> = ({ name }) => (
  <span className="shrink-0 inline-flex items-center rounded-full border border-[color:var(--ds-accent-2,#C5A059)]/25 bg-white/[0.03] px-4 py-2 text-xs sm:text-sm font-semibold text-[#E8DCC8] whitespace-nowrap">
    {name}
  </span>
);

const Marquee: React.FC<{ items: string[]; reverse?: boolean }> = ({ items, reverse }) => (
  <div className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]">
    <div
      className="flex w-max gap-3 ds-ota-marquee"
      style={{ animationDirection: reverse ? 'reverse' : 'normal' }}
      aria-hidden="true"
    >
      {[...items, ...items].map((n, i) => (
        <Chip key={`${n}-${i}`} name={n} />
      ))}
    </div>
  </div>
);

/** Home page: "Connected to 150+ OTAs" (channel manager reach). */
export const OtaNetworkSection: React.FC = () => {
  const { activeSeoPage, navigateToSeoRoute } = useFrontWebsitePrototype();
  if (activeSeoPage !== 'home') return null;
  const all = [...ROW_ONE, ...ROW_TWO];
  return (
    <section
      id="ota-network"
      data-testid="home-ota-section"
      className="relative py-12 sm:py-14 lg:py-16 px-4 sm:px-6 lg:px-10 border-b border-[color:var(--ds-accent-2,#C5A059)]/15 bg-gradient-to-b from-[#0E0906] via-[#130C08] to-[#0E0906] overflow-hidden"
    >
      <style>{`@keyframes ds-ota-scroll{from{transform:translateX(0)}to{transform:translateX(-50%)}}.ds-ota-marquee{animation:ds-ota-scroll 45s linear infinite}@media (prefers-reduced-motion: reduce){.ds-ota-marquee{animation:none}}`}</style>
      <div className="w-full max-w-[1440px] mx-auto space-y-8">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF6A] font-bold block">Channel Manager</span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-medium text-white leading-tight">
            Sell on <span className="text-[#E5C687]">150+ OTAs</span> from one screen
          </h2>
          <p className="text-sm text-[#BFAF97] leading-relaxed">
            Rates, availability and bookings stay in sync with the big booking sites. A room sold on one site closes on all the
            others, so there are no double bookings.
          </p>
        </div>

        <div className="space-y-3">
          <Marquee items={ROW_ONE} />
          <Marquee items={ROW_TWO} reverse />
          {/* Screen readers and search engines get the plain list. */}
          <ul className="sr-only">
            {all.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-4xl mx-auto">
          {[
            { icon: RefreshCw, title: 'Two-way sync', text: 'Rates, inventory and new bookings flow both ways.' },
            { icon: ShieldCheck, title: 'No double bookings', text: 'One room count for every channel.' },
            { icon: Zap, title: '+ Your own website', text: 'Direct bookings with no commission.' },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-[color:var(--ds-accent-2,#C5A059)]/20 bg-white/[0.02] p-4 text-center">
              <f.icon className="w-5 h-5 mx-auto text-[#D4AF6A]" />
              <p className="mt-2 text-sm font-bold text-white">{f.title}</p>
              <p className="text-xs text-[#BFAF97]">{f.text}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <button
            type="button"
            onClick={() => navigateToSeoRoute('hotel-channel-manager')}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/50 px-5 py-2.5 text-sm font-bold text-[#E5C687] hover:bg-[#D4AF6A]/10"
          >
            See the channel manager
          </button>
        </div>
      </div>
    </section>
  );
};
