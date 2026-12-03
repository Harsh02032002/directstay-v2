// Helpers created inside startServer() (legacy/server.ts) that the route modules need. They are passed as one
// object so the routes keep their original code; typed loosely on purpose (the legacy code is not strict).
export type LegacyRouteContext = Record<string, any>;
