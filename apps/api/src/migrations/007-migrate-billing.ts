/**
 * 007-migrate-billing: Invoices and credit notes.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '007-migrate-billing',
  'Invoices and credit notes',
  '007-billing'
);
