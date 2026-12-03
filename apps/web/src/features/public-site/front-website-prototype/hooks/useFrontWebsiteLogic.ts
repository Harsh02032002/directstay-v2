import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { trackSeoConversionEvent } from '../../seoManager';

export function useFrontWebsiteLogic(ctx: any): any {
  const {
    contactName,
    setContactName,
    setContactHotel,
    contactPhone,
    setContactPhone,
    setContactMessage,
    setContactSubmitted,
  } = ctx;
  const handleContactFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) {
      showToast('Please enter your Name and Contact Phone.', 'warning');
      return;
    }
    trackSeoConversionEvent('contact_form_submission', {
      pagePath: typeof window !== 'undefined' ? window.location.pathname : '/contact/'
    });
    setContactSubmitted(true);
    showToast(
      `Thank you, ${contactName.trim()}! Your enquiry has been received by the DirectStay team.`,
      'success',
      'Enquiry Submitted'
    );
    setContactName('');
    setContactHotel('');
    setContactPhone('');
    setContactMessage('');
  };

  return {
    handleContactFormSubmit,
  };
}
