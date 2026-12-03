/**
 * 004-migrate-bookings-stays: Bookings, check-ins (stays), shift handovers, travel agents, agent commissions.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '004-migrate-bookings-stays',
  'Bookings, check-ins (stays), shift handovers, travel agents, agent commissions',
  '004-bookings-stays'
);
