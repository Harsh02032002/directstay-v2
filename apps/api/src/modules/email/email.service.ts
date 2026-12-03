/**
 * DirectStay Luxury Cloud PMS — Enterprise Email Notification Engine
 * Re-exports all 15 HTML email templates from modular template files.
 */
export type { EmailDispatchOptions } from './email.templates.shared';
export {
  getSuperAdminOnboardingAlertEmail,
  getHotelOnboardingEmail,
  getHotelProfileActivatedEmail,
  getTrialExpiryWarningEmail,
  getSubscriptionExpiredEmail,
} from './email.templates.onboarding';
export {
  getGuestTaxInvoiceEmail,
  getGuestBookingConfirmationEmail,
  getGuestCheckInWelcomeEmail,
  getGuestCheckoutThankYouEmail,
} from './email.templates.guest';
export {
  getStaffLoginCredentialsEmail,
  getStaffSalaryPayslipEmail,
  getDailyNightAuditSummaryEmail,
  getDailySalesReportEmail,
  getSaaSRenewalReceiptEmail,
  getPasswordResetOtpEmail,
} from './email.templates.operations';
