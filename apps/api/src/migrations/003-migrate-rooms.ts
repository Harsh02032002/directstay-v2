/**
 * 003-migrate-rooms: Rooms, room blocks, rate history, room checks, housekeeping logs.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '003-migrate-rooms',
  'Rooms, room blocks, rate history, room checks, housekeeping logs',
  '003-rooms'
);
