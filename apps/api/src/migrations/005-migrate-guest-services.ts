/**
 * 005-migrate-guest-services: Lost & found, laundry, water bottles, notifications.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '005-migrate-guest-services',
  'Lost & found, laundry, water bottles, notifications',
  '005-guest-services'
);
