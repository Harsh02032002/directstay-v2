// /pricing/ page: light layout with a Monthly / Yearly switch, plan cards, a compare table and a closing call to action.
// Plans, prices and features come from SuperAdmin -> Website CMS pricing cards; monthly prices from the renewal plans.
import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Minus, Plus, X } from 'lucide-react';
import { pricingCardDisplay } from '@directstay/shared/seo/publicSite';
import { MONTHLY_PLAN_PRICES } from '@directstay/shared/billing/renewalPlans';
import { useFrontWebsitePrototype } from '../context';

type Billing = 'yearly' | 'monthly';
type PlanCode = 'standard' | 'professional' | 'advanced';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const priceOf = (text: unknown) => Number(String(text || '').replace(/[^0-9.]/g, '')) || 0;

function planCodeOf(card: any): PlanCode | null {
  const s = `${card?.id || ''} ${card?.title || ''}`.toLowerCase();
  if (s.includes('advanced')) return 'advanced';
  if (s.includes('professional')) return 'professional';
  if (s.includes('standard')) return 'standard';
  return null;
}

/** Short name and one-line tagline for a card: "Standard Plan – PMS" -> "Standard" / "PMS". */
function splitTitle(title: string): { name: string; tag: string } {
  const [head, ...rest] = String(title || '').split(/\s+[–-]\s+/);
  return { name: head.replace(/\s+plan$/i, '').trim() || title, tag: rest.join(' – ') };
}

const COMPARE: { group: string; rows: { label: string; plans: PlanCode[] }[] }[] = [
  {
    group: 'Front office',
    rows: [
      { label: 'Unlimited rooms and bookings', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Reservations and front desk', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Check-in and check-out', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Housekeeping', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Mobile app access', plans: ['standard', 'professional', 'advanced'] },
    ],
  },
  {
    group: 'Billing, POS & operations',
    rows: [
      { label: 'GST billing and invoicing', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Restaurant POS and KOT', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Inventory and laundry', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Financial reports and expenses', plans: ['standard', 'professional', 'advanced'] },
    ],
  },
  {
    group: 'Channel manager (OTAs)',
    rows: [
      { label: 'OTA channel manager', plans: ['professional', 'advanced'] },
      { label: 'Real-time room availability sync', plans: ['professional', 'advanced'] },
      { label: 'Centralised rate management', plans: ['professional', 'advanced'] },
      { label: 'Automatic OTA booking import', plans: ['professional', 'advanced'] },
      { label: 'OTA booking reports', plans: ['professional', 'advanced'] },
    ],
  },
  {
    group: 'Direct bookings & website',
    rows: [
      { label: 'Direct booking engine', plans: ['advanced'] },
      { label: 'Hotel website with your own domain', plans: ['advanced'] },
      { label: 'Online payment integration', plans: ['advanced'] },
      { label: 'WhatsApp automation', plans: ['advanced'] },
      { label: 'Advanced business analytics', plans: ['advanced'] },
    ],
  },
  {
    group: 'Support',
    rows: [
      { label: 'Customer support', plans: ['standard', 'professional', 'advanced'] },
      { label: 'Priority support', plans: ['professional', 'advanced'] },
      { label: 'Onboarding and staff training', plans: ['advanced'] },
      { label: 'Dedicated account manager', plans: ['advanced'] },
    ],
  },
];

const eyebrow = 'inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#6B6459]';
const dot = <span className="w-1.5 h-1.5 rounded-full bg-[color:var(--ds-accent,#C49A3A)]" />;

export const PricingPageLight: React.FC = () => {
  const { pricingCards, handleStartOnboard, isSubmittingOnboard, navigateSeo } = useFrontWebsitePrototype();
  const [billing, setBilling] = useState<Billing>('yearly');
  const [openGroup, setOpenGroup] = useState<number | null>(0);

  const trialCard = (pricingCards || []).find((c: any) => c.planKey === 'Trial');
  const plans = useMemo(
    () =>
      (pricingCards || [])
        .filter((c: any) => c.planKey !== 'Trial')
        .map((c: any) => {
          const code = planCodeOf(c);
          const yearly = priceOf(c.priceText);
          const monthly = code ? MONTHLY_PLAN_PRICES[code] || 0 : 0;
          return { card: c, code, yearly, monthly, display: pricingCardDisplay(c), ...splitTitle(c.title) };
        }),
    [pricingCards]
  );
  const popularIdx = (() => {
    const marked = plans.findIndex((p: any) => p.card.isPopular ?? p.card.isHighlighted);
    if (marked >= 0) return marked;
    const pro = plans.findIndex((p: any) => p.code === 'professional');
    return pro >= 0 ? pro : Math.min(1, plans.length - 1);
  })();
  const bestSave = plans.reduce((best: number, p: any) => {
    if (!p.monthly || !p.yearly) return best;
    return Math.max(best, Math.round((1 - p.yearly / (p.monthly * 12)) * 100));
  }, 0);
  const hasMonthly = plans.some((p: any) => p.monthly > 0);
  const startTrial = () => handleStartOnboard('Trial', trialCard?.id);
  const comparePlans = plans.filter((p: any) => p.code);

  return (
    <div className="bg-[#FAF8F4] text-[#1A1714]" data-testid="pricing-page-light">
      <div
        className="max-w-[1180px] mx-auto px-4 sm:px-6 lg:px-8 border-x border-[#ECE7DE]"
        style={{
          backgroundImage:
            'linear-gradient(#EFEAE1 1px, transparent 1px), linear-gradient(90deg, #EFEAE1 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          backgroundPosition: 'center top',
        }}
      >
        {/* Hero */}
        <section className="pt-16 sm:pt-24 pb-10 text-center">
          <span className={eyebrow}>
            {dot} Pricing
          </span>
          <h1 className="mt-5 text-[40px] leading-[1.02] sm:text-6xl lg:text-7xl font-semibold tracking-[-0.035em]">
            Simple pricing,
            <br />
            for every hotel.
          </h1>
          <p className="mt-6 max-w-2xl mx-auto text-base sm:text-lg text-[#5C554B] leading-relaxed">
            One flat price for your property, with unlimited rooms and bookings. No commission on any booking, and no setup
            charges.
          </p>
        </section>

        {/* Billing switch */}
        {hasMonthly && (
          <section className="max-w-xl mx-auto mb-12">
            <div className="rounded-2xl bg-white border border-[#E7E1D7] p-4 sm:p-5 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
              <div className={`${eyebrow} mb-3`}>Billing</div>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#F4F1EB] border border-[#ECE7DE]" role="tablist">
                {(['monthly', 'yearly'] as Billing[]).map(b => (
                  <button
                    key={b}
                    type="button"
                    role="tab"
                    aria-selected={billing === b}
                    onClick={() => setBilling(b)}
                    data-billing={b}
                    className={`py-2.5 rounded-lg text-sm font-medium transition ${
                      billing === b ? 'bg-white text-[#1A1714] shadow-sm border border-[#E7E1D7]' : 'text-[#7A7266] hover:text-[#1A1714]'
                    }`}
                  >
                    {b === 'monthly' ? 'Monthly' : 'Yearly'}
                  </button>
                ))}
              </div>
              {bestSave > 0 && (
                <p className="mt-3 text-sm text-[color:var(--ds-accent-dark,#8A6A22)] font-medium">
                  Pay yearly and save up to {bestSave}%
                </p>
              )}
            </div>
          </section>
        )}

        {/* Plan cards */}
        <section className="grid gap-5 md:grid-cols-3 items-stretch pb-8">
          {plans.map((p: any, i: number) => {
            const popular = i === popularIdx;
            const monthlyMode = billing === 'monthly' && p.monthly > 0;
            const price = monthlyMode ? p.monthly : p.yearly;
            const perMonth = !monthlyMode && p.yearly ? Math.round(p.yearly / 12) : 0;
            return (
              <div
                key={p.card.id || i}
                data-plan={p.code || p.card.id}
                className={`relative flex flex-col rounded-2xl bg-white p-6 sm:p-7 ${
                  popular ? 'border-2 border-[#1A1714] shadow-[0_24px_50px_-24px_rgba(26,23,20,0.35)]' : 'border border-[#E7E1D7] shadow-[0_18px_40px_-28px_rgba(26,23,20,0.25)]'
                }`}
              >
                {popular && (
                  <span className="absolute -top-3 left-6 px-3 py-1 rounded-full bg-[#1A1714] text-white text-[10px] font-mono uppercase tracking-[0.16em]">
                    {p.card.badgeText || 'Most popular'}
                  </span>
                )}
                <h2 className="text-xl font-semibold tracking-tight">{p.name}</h2>
                <p className="text-sm text-[#7A7266] mt-0.5 min-h-[20px]">{p.tag}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-5xl font-semibold tracking-[-0.03em]">{inr(price)}</span>
                  <span className="text-sm text-[#7A7266]">{monthlyMode ? '/month' : '/year'}</span>
                </div>
                <p className="text-sm text-[#7A7266] mt-2 min-h-[40px]">
                  {monthlyMode ? (
                    <>Billed monthly · + 18% GST</>
                  ) : (
                    <>
                      {perMonth > 0 && <>about {inr(perMonth)}/month · </>}billed yearly · + 18% GST
                      {p.display.regularPrice && (
                        <span className="block">
                          <span className="line-through">{inr(p.display.regularPrice)}</span>
                          {p.display.saveAmount ? (
                            <span className="ml-2 text-emerald-700 font-medium">Save {inr(p.display.saveAmount)} in the first year</span>
                          ) : null}
                        </span>
                      )}
                    </>
                  )}
                </p>

                <div className="my-6 h-px bg-[#EFEAE1]" />
                <ul className="space-y-3 text-[15px] text-[#2E2A25] flex-1">
                  {(p.card.features || []).map((f: string, k: number) => (
                    <li key={k} className="flex gap-3">
                      <Check className="w-4 h-4 mt-1 shrink-0 text-emerald-600" />
                      <span className="leading-snug">{f}</span>
                    </li>
                  ))}
                </ul>
                {/channel manager|\bota\b/i.test(`${p.card.title} ${p.card.description}`) && (
                  <p className="mt-4 text-xs text-[#8C8478] leading-relaxed">
                    OTA connections depend on supported integrations, OTA approval and any third-party charges.
                  </p>
                )}

                <button
                  type="button"
                  disabled={isSubmittingOnboard}
                  onClick={() => (monthlyMode ? startTrial() : handleStartOnboard(p.card.planKey || 'Yearly', p.card.id))}
                  className={`mt-7 w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl text-[15px] font-semibold transition disabled:opacity-50 ${
                    popular
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white hover:brightness-95 shadow-[0_10px_24px_-12px_rgba(196,154,58,0.8)]'
                      : 'bg-white border border-[#E1DACF] text-[#1A1714] hover:border-[#1A1714]'
                  }`}
                >
                  {monthlyMode ? 'Start free trial' : p.card.buttonText || `Choose ${p.name}`}
                  <ArrowRight className="w-4 h-4" />
                </button>
                {monthlyMode && (
                  <p className="mt-2 text-xs text-center text-[#8C8478]">
                    Pay monthly from Settings → Renew after your trial.
                  </p>
                )}
              </div>
            );
          })}
        </section>

        {/* Trial strip */}
        {trialCard && (
          <section className="mb-10 rounded-2xl bg-white border border-[#E7E1D7] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
            <div>
              <div className="font-semibold text-lg">{trialCard.title || '7-day free trial'}</div>
              <div className="text-sm text-[#7A7266]">
                {String(trialCard.gstText || 'No payment and no card needed').replace(/[.\s]+$/, '')}. Try the full front desk, billing and POS.
              </div>
            </div>
            <button
              type="button"
              onClick={startTrial}
              disabled={isSubmittingOnboard}
              className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1A1714] text-white text-sm font-semibold hover:bg-black disabled:opacity-50"
            >
              {trialCard.buttonText || 'Start free trial'} <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        )}

        {/* Trust row + fine print */}
        <section className="text-center pb-16 border-b border-[#ECE7DE]">
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-[15px] text-[#3A352E]">
            {['No setup charges', 'No commission on bookings', 'Unlimited rooms', 'Mobile app included'].map(t => (
              <span key={t} className="inline-flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" /> {t}
              </span>
            ))}
          </div>
          <p className="mt-6 max-w-3xl mx-auto text-sm text-[#8C8478] leading-relaxed">
            Prices are per property and do not include 18% GST, which is added to every invoice. A first-year offer price
            renews at the regular price shown on the plan.
          </p>
        </section>

        {/* Compare plans */}
        {comparePlans.length > 0 && (
          <section className="py-20" data-testid="pricing-compare">
            <div className="text-center">
              <span className={eyebrow}>
                {dot} Compare plans
              </span>
              <h2 className="mt-4 text-4xl sm:text-5xl font-semibold tracking-[-0.03em] leading-[1.05]">
                Pick the plan that
                <br />
                suits your hotel.
              </h2>
            </div>
            <div className="mt-12 rounded-2xl bg-white border border-[#E7E1D7] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left">
                  <thead>
                    <tr className="bg-[#FAF8F4] text-sm">
                      <th className="py-4 px-5 font-normal text-[#7A7266] w-[40%]">Feature</th>
                      {comparePlans.map((p: any) => (
                        <th
                          key={p.code}
                          className={`py-4 px-3 text-center font-semibold ${plans.indexOf(p) === popularIdx ? 'text-[color:var(--ds-accent-dark,#8A6A22)]' : ''}`}
                        >
                          {p.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {COMPARE.map((g, gi) => {
                    const open = openGroup === gi;
                    return (
                      <tbody key={g.group}>
                        <tr className="border-t border-[#EFEAE1]">
                          <td colSpan={comparePlans.length + 1} className="p-0">
                            <button
                              type="button"
                              onClick={() => setOpenGroup(open ? null : gi)}
                              aria-expanded={open}
                              className="w-full flex items-center justify-between py-4 px-5 text-left text-[17px] font-medium hover:bg-[#FCFBF8]"
                            >
                              {g.group}
                              {open ? <X className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" /> : <Plus className="w-4 h-4 text-[#7A7266]" />}
                            </button>
                          </td>
                        </tr>
                        {open &&
                          g.rows.map(r => (
                            <tr key={r.label} className="border-t border-[#F3EFE8] text-[15px]">
                              <td className="py-3.5 px-5 text-[#3A352E]">{r.label}</td>
                              {comparePlans.map((p: any) => (
                                <td key={p.code} className="py-3.5 px-3 text-center">
                                  {r.plans.includes(p.code) ? (
                                    <span className="inline-flex w-7 h-7 rounded-full bg-emerald-50 border border-emerald-100 items-center justify-center">
                                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                                    </span>
                                  ) : (
                                    <Minus className="w-4 h-4 inline text-[#C9C2B6]" />
                                  )}
                                </td>
                              ))}
                            </tr>
                          ))}
                      </tbody>
                    );
                  })}
                </table>
              </div>
            </div>
          </section>
        )}

        {/* Closing call to action */}
        <section className="relative py-20 text-center border-t border-[#ECE7DE] overflow-hidden">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-64"
            style={{ background: 'radial-gradient(60% 100% at 50% 100%, rgba(196,154,58,0.18), transparent 70%)' }}
          />
          <h2 className="relative text-4xl sm:text-6xl font-semibold tracking-[-0.035em]">Start today.</h2>
          <p className="relative mt-5 max-w-xl mx-auto text-lg text-[#5C554B]">
            Try DirectStay free for 7 days. Bring your old guest and booking data with Excel import.
          </p>
          <div className="relative mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px] text-[#3A352E]">
            {['No commission on bookings', 'No setup charges', 'Works on mobile and computer'].map(t => (
              <span key={t} className="inline-flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" /> {t}
              </span>
            ))}
          </div>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startTrial}
              disabled={isSubmittingOnboard}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] text-white font-semibold hover:brightness-95 disabled:opacity-50"
            >
              Start free trial <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateSeo?.('contact')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-[#E1DACF] font-semibold hover:border-[#1A1714]"
            >
              Talk to us
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
