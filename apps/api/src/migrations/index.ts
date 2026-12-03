/** The storage migrations, in the order they run. */
import m001 from './001-create-collections';
import m002 from './002-migrate-hotels-users';
import m003 from './003-migrate-rooms';
import m004 from './004-migrate-bookings-stays';
import m005 from './005-migrate-guest-services';
import m006 from './006-migrate-pos';
import m007 from './007-migrate-billing';
import m008 from './008-migrate-finance';
import m009 from './009-migrate-operations';
import m010 from './010-activate-collection-storage';
import type { Migration } from './migrationRunner';

export const MIGRATIONS: Migration[] = [m001, m002, m003, m004, m005, m006, m007, m008, m009, m010];
