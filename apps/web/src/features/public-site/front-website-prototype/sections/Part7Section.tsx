import React from 'react';
import { Hotel, ArrowRight, Phone, Mail, MapPin } from 'lucide-react';
import { trackSeoConversionEvent } from '../../seoManager';
import { MobileSwipeGallery } from '../shared';
import { useFrontWebsitePrototype } from '../context';

export const Part7Section: React.FC = () => {
  const {
    systemWebsite,
    isMainSixSectionPage,
    contactFormTopic,
    setContactFormTopic,
    contactFormName,
    setContactFormName,
    contactFormHotel,
    setContactFormHotel,
    contactFormPhone,
    setContactFormPhone,
    contactFormMessage,
    setContactFormMessage,
    contactFormSubmitted,
    formattedSupportPhone,
    whatsappNumberDigits,
    telHref,
    whatsappHref,
    handleStartOnboard,
    handleContactFormSubmit,
  } = useFrontWebsitePrototype();
  return (
    <>
{isMainSixSectionPage && (
      <section
        id="contact"
        className="relative py-10 sm:py-12 lg:py-14 px-4 sm:px-6 lg:px-10 bg-gradient-to-b from-[#0E0906] via-[color:var(--ds-primary-2,#120C08)] to-[#080503] border-t border-[color:var(--ds-accent-2,#C9A65B)]/15"
      >
        <div className="max-w-6xl mx-auto space-y-8">
          {/* Section Header */}
          <div className="max-w-2xl mx-auto text-center space-y-2.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] bg-[#1F150E] border border-[color:var(--ds-accent-2,#C9A65B)]/30 px-3 py-1 rounded-full">
              Contact DirectStay PMS
            </span>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-semibold text-[#FAF6F0] tracking-tight leading-[1.15]">
              {systemWebsite.contactHeading || "Let's Discuss Your Growth"}
            </h2>

            <p className="text-[#C7B9A5] text-sm sm:text-base leading-relaxed max-w-xl mx-auto font-normal">
              {systemWebsite.contactSubtitle ||
                'Get in touch directly with our support specialists for product demonstrations, subscription enquiries, onboarding and hotel management software support.'}
            </p>
          </div>

          {/* 3 Equal-Height Contact Cards (Swipeable Gallery on Mobile) */}
          <MobileSwipeGallery
            desktopGridClass="md:grid md:grid-cols-3 md:gap-5 lg:gap-6 items-stretch"
            label="Swipe Contact Channels →"
          >
            {/* Card 1: Email Us */}
            <div className="group h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <Mail className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactEmailTitle || 'Email Us'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactEmailSubtitle || 'Direct Enterprise & Onboarding Desk'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <a
                  href={`mailto:${systemWebsite.supportEmail}`}
                  className="text-xs sm:text-sm text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] hover:underline font-mono font-medium break-all transition-colors"
                >
                  {systemWebsite.supportEmail}
                </a>
              </div>
            </div>

            {/* Card 2: Call Helpline */}
            <div className="group h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <Phone className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactPhoneTitle || 'Call Helpline'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactPhoneSubtitle || 'Priority Setup & Technical Support Line'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <a
                  href={telHref}
                  className="text-sm sm:text-base text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] hover:underline font-mono font-bold tracking-wide transition-colors"
                >
                  {formattedSupportPhone}
                </a>
              </div>
            </div>

            {/* Card 3: Headquarters */}
            <div className="group h-full rounded-2xl bg-gradient-to-b from-[#1D140E]/90 via-[#150E0A]/95 to-[#100A07] border border-[color:var(--ds-accent-2,#C9A65B)]/25 hover:border-[#DFBD78]/50 p-6 flex flex-col justify-between text-center shadow-[0_14px_35px_rgba(0,0,0,0.45)] hover:-translate-y-1 transition-all duration-300">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2A1D13] to-[#17100A] border border-[color:var(--ds-accent-2,#C9A65B)]/35 flex items-center justify-center mx-auto text-[color:var(--ds-accent-light,#E5C687)] group-hover:border-[color:var(--ds-accent-light,#E5C687)]/60 transition-colors">
                  <MapPin className="w-4 h-4 stroke-[1.8]" />
                </div>
                <div>
                  <h3 className="text-sm font-serif font-bold text-[#FAF6F0]">
                    {systemWebsite.contactAddressTitle || 'Headquarters'}
                  </h3>
                  <p className="text-[11px] text-[#9E8D78] mt-0.5">
                    {systemWebsite.contactAddressSubtitle || 'Registered Hospitality Operations Hub'}
                  </p>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-[color:var(--ds-accent-2,#C9A65B)]/15">
                <p className="text-xs sm:text-sm text-[#EAE0D3] font-serif leading-relaxed">
                  {systemWebsite.contactAddress}
                </p>
              </div>
            </div>
          </MobileSwipeGallery>

          {/* Direct Contact & Demo Enquiry Form (Fires contact_form_submission event) */}
          <div className="rounded-2xl bg-gradient-to-b from-[#1B120C]/90 to-[color:var(--ds-primary-2,#120C08)] border border-[color:var(--ds-accent-2,#C9A65B)]/25 p-6 sm:p-8 shadow-[0_14px_35px_rgba(0,0,0,0.45)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[color:var(--ds-accent-light,#E5C687)] block">
                  Demo &amp; Subscription Enquiry Desk
                </span>
                <h3 className="text-xl sm:text-2xl font-serif font-bold text-[#FAF6F0]">
                  Send an Enquiry or Request Onboarding Support
                </h3>
                <p className="text-xs sm:text-sm text-[#C7B9A5] leading-relaxed">
                  Share your hotel details below and our DirectStay onboarding specialists will assist you with a live product demonstration, room inventory setup, or custom GST invoice configuration.
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleStartOnboard('Trial')}
                    className="inline-flex items-center gap-1.5 text-xs font-serif font-bold text-[color:var(--ds-accent-light,#E5C687)] hover:text-[#FAF6F0] underline underline-offset-4 cursor-pointer"
                  >
                    <Hotel className="w-3.5 h-3.5 text-[#D4AF6A]" />
                    <span>Want to onboard your hotel now? Click here to Register Property →</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleContactFormSubmit} className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <input
                  type="text"
                  required
                  placeholder="Your Name *"
                  value={contactFormName}
                  onChange={(e) => setContactFormName(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Hotel / Property Name"
                  value={contactFormHotel}
                  onChange={(e) => setContactFormHotel(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  placeholder="Phone / WhatsApp Number *"
                  value={contactFormPhone}
                  onChange={(e) => setContactFormPhone(e.target.value)}
                  className="w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                />
                <select
                  value={contactFormTopic}
                  onChange={(e) => setContactFormTopic(e.target.value)}
                  aria-label="Enquiry Topic"
                  className="w-full text-xs sm:text-sm bg-[#140D09] border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2.5 text-[#FAF6F0] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none"
                >
                  <option value="Product Demo">Request Product Demo</option>
                  <option value="Hotel Property Onboarding">Hotel Property Onboarding</option>
                  <option value="Subscription Pricing">Subscription Pricing Enquiry</option>
                  <option value="Technical Support">Hotel PMS Technical Support</option>
                </select>
                <textarea
                  rows={2}
                  placeholder="Tell us about your hotel rooms or requirements (optional)"
                  value={contactFormMessage}
                  onChange={(e) => setContactFormMessage(e.target.value)}
                  className="sm:col-span-2 w-full text-xs sm:text-sm bg-black/40 border border-[color:var(--ds-accent-2,#C9A65B)]/25 rounded-xl px-3.5 py-2 text-[#FAF6F0] placeholder-[#9E8D78] focus:border-[color:var(--ds-accent-light,#E5C687)] focus:outline-none resize-none"
                />
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-[#9E8D78]">
                    {contactFormSubmitted
                      ? '✓ Enquiry recorded! Our onboarding specialist will contact you shortly.'
                      : 'We respect your privacy and never share hotel contact details.'}
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[color:var(--ds-accent-light,#E5C687)] via-[#D4AF6A] to-[#B88E42] text-[color:var(--ds-primary-2,#120C08)] font-serif font-black text-xs tracking-wide shadow-md cursor-pointer"
                  >
                    <span>Submit Hotel Enquiry</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
      )}
{/* FLOATING WHATSAPP BUTTON (Raised above Mobile Bottom Navbar) */}
{systemWebsite.hasWhatsapp !== false && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackSeoConversionEvent('whatsapp_click', {
              leadSource: 'WhatsApp',
              pagePath: typeof window !== 'undefined' ? window.location.pathname : '/'
            })
          }
          aria-label="Chat on WhatsApp"
          title={`WhatsApp Live Chat (+${whatsappNumberDigits})`}
          className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-40 w-13 h-13 lg:w-14 lg:h-14 rounded-full bg-[#25D366] hover:bg-[#20BD5A] text-white flex items-center justify-center shadow-[0_8px_28px_rgba(37,211,102,0.45)] hover:shadow-[0_12px_36px_rgba(37,211,102,0.65)] hover:scale-105 active:scale-95 transition-all duration-200 border-2 border-white/25 cursor-pointer"
        >
          <svg
            className="w-7 h-7 fill-current"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.86 11.86 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.37a9.85 9.85 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.89-9.89 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
          </svg>
        </a>
      )}
{/* FOOTER */}
    </>
  );
};
