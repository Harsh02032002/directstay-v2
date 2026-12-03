/**
 * 006-migrate-pos: Restaurant: menu items, categories, tables, coupons, orders / KOTs, advance bookings.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '006-migrate-pos',
  'Restaurant: menu items, categories, tables, coupons, orders / KOTs, advance bookings',
  '006-pos'
);
