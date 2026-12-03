/**
 * 008-migrate-finance: Expenses, vouchers, vendors and bills, owner payments, reimbursements, day closings, petty cash, accounts, misc income.
 * Copies these keys of FULL_PMS_BACKUP into their collections (see db/collections.ts) and verifies every record.
 */
import { copyDomainMigration } from './copyState';

export default copyDomainMigration(
  '008-migrate-finance',
  'Expenses, vouchers, vendors and bills, owner payments, reimbursements, day closings, petty cash, accounts, misc income',
  '008-finance'
);
