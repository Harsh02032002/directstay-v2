/**
 * 009-migrate-operations: Inventory, assets, OTA, override logs, queued audit entries, and every other state value (settings, website, ...).
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '009-migrate-operations',
  'Inventory, assets, OTA, override logs, queued audit entries, and every other state value (settings, website, ...)',
  '009-operations', { withUnregistered: true }
);
