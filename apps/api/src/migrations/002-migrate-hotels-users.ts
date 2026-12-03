/**
 * 002-migrate-hotels-users: Hotels, plans, website pages, staff, roles, leave, policies.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '002-migrate-hotels-users',
  'Hotels, plans, website pages, staff, roles, leave, policies',
  '002-hotels-users'
);
