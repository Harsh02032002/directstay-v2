// Entry point of the migrated v1 server inside the monorepo.
// sandbox must load first: it blocks real e-mails / payments / OTA calls and non-test databases outside production.
import './sandbox';
import './server';
