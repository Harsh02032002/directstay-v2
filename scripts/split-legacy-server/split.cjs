#!/usr/bin/env node
/**
 * Splits apps/api/src/legacy/server.ts (one 15k-line file) into:
 *   - legacy/core.ts                 module-level state, DB connection, persistence helpers (exported)
 *   - legacy/server.ts               startServer(): middleware + shared helpers + route registration
 *   - modules/<area>/<area>.routes.ts  the HTTP routes of each area, moved VERBATIM
 *
 * Route code is not edited, with two mechanical exceptions:
 *   - assignments to module-level state (`memStateDoc = x`) become setter calls (`setMemStateDoc(x)`), because ES
 *     modules cannot assign imported bindings;
 *   - helpers that lived inside startServer() reach the route files through a context object (`ctx`) and are
 *     destructured under their original names at the top of each register function.
 * Express registration order is preserved: routes registered before the /api logging middleware stay before it
 * ("early" slot); all others are registered where the last moved route used to be ("main" slot). Paths of
 * different areas never overlap, so the order between areas does not matter.
 *
 *   node scripts/split-legacy-server/split.cjs            # rewrite files
 *   node scripts/split-legacy-server/split.cjs --dry      # only print the plan
 */
const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const API = path.join(ROOT, 'apps/api/src');
const SERVER = path.join(API, 'legacy/server.ts');
const DRY = process.argv.includes('--dry');

// second path segment (/api/<seg>/...) -> module folder / file stem / register function name
const AREAS = {
  db: ['state', 'state', 'State'],
  public: ['public', 'public', 'Public'],
  grc: ['grc', 'grc', 'Grc'],
  invoices: ['invoices', 'invoices', 'Invoices'],
  hotels: ['hotels', 'hotels', 'Hotels'],
  'audit-logs': ['audit-logs', 'auditLogs', 'AuditLogs'],
  'custom-guests': ['guests', 'customGuests', 'CustomGuests'],
  billing: ['billing', 'billing', 'Billing'],
  payments: ['payments', 'payments', 'Payments'],
  pos: ['pos', 'pos', 'Pos'],
  auth: ['auth', 'auth', 'Auth'],
  subscriptions: ['subscriptions', 'subscriptions', 'Subscriptions'],
  superadmin: ['superadmin', 'superadmin', 'Superadmin'],
  system: ['system', 'system', 'System'],
  tenant: ['tenant', 'tenant', 'Tenant'],
  notifications: ['notifications', 'notifications', 'Notifications'],
  bookings: ['bookings', 'bookings', 'Bookings'],
  email: ['email', 'email', 'Email'],
  'guest-services': ['guest-services', 'guestServices', 'GuestServices'],
  finance: ['finance', 'finance', 'Finance'],
  reports: ['reports', 'reports', 'Reports'],
  cron: ['cron', 'cron', 'Cron'],
  pms: ['pms-modules', 'pmsModules', 'PmsModules'],
  ota: ['ota', 'ota', 'Ota'],
  webhooks: ['ota', 'ota', 'Ota'], // OTA webhooks share paths with /api/ota/aiosell/webhook: keep them in one file
  ai: ['ai', 'ai', 'Ai'],
};

const src = fs.readFileSync(SERVER, 'utf8');
const sf = ts.createSourceFile(SERVER, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const fail = (msg) => {
  console.error('ABORT: ' + msg);
  process.exit(1);
};

// ---------- declarations ----------
function bindingNames(name, out) {
  if (ts.isIdentifier(name)) out.push(name.text);
  else for (const el of name.elements) if (!ts.isOmittedExpression(el)) bindingNames(el.name, out);
}
function declared(st) {
  const out = [];
  if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) out.push(st.name.text);
  else if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) bindingNames(d.name, out);
  else if ((ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) out.push(st.name.text);
  return out;
}
const isLet = (st) => ts.isVariableStatement(st) && !(st.declarationList.flags & ts.NodeFlags.Const);
const isTypeDecl = (st) => ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st);

const imports = sf.statements.filter(ts.isImportDeclaration);
const startFn = sf.statements.find((s) => ts.isFunctionDeclaration(s) && s.name && s.name.text === 'startServer');
const startCall = sf.statements.find(
  (s) => ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) && s.expression.expression.getText() === 'startServer'
);
if (!startFn || !startCall) fail('startServer not found');
if (sf.statements.indexOf(startCall) !== sf.statements.length - 1) fail('startServer() is not the last statement');

const coreStatements = sf.statements.filter((s) => s !== startFn && s !== startCall && !ts.isImportDeclaration(s));
const coreNames = new Map(); // name -> statement
for (const st of coreStatements) for (const n of declared(st)) coreNames.set(n, st);
const coreLets = new Set();
for (const st of coreStatements) if (isLet(st)) for (const n of declared(st)) coreLets.add(n);

const importNames = new Map(); // local name -> import decl
for (const imp of imports) {
  const c = imp.importClause;
  if (!c) continue;
  if (c.name) importNames.set(c.name.text, imp);
  if (c.namedBindings) {
    if (ts.isNamespaceImport(c.namedBindings)) importNames.set(c.namedBindings.name.text, imp);
    else for (const e of c.namedBindings.elements) importNames.set(e.name.text, imp);
  }
}

// ---------- startServer statements ----------
const body = startFn.body.statements;
const localDecl = new Map(); // name -> {stmt, index, kind}
body.forEach((st, i) => {
  for (const n of declared(st))
    localDecl.set(n, {
      st,
      index: i,
      kind: ts.isFunctionDeclaration(st) ? 'function' : isTypeDecl(st) ? 'type' : isLet(st) ? 'let' : 'const',
    });
});

function appCall(st) {
  if (!ts.isExpressionStatement(st) || !ts.isCallExpression(st.expression)) return null;
  const ce = st.expression;
  if (!ts.isPropertyAccessExpression(ce.expression) || ce.expression.expression.getText() !== 'app') return null;
  const method = ce.expression.name.text;
  const a0 = ce.arguments[0];
  let paths = [];
  if (a0 && (ts.isStringLiteral(a0) || ts.isNoSubstitutionTemplateLiteral(a0))) paths = [a0.text];
  else if (a0 && ts.isArrayLiteralExpression(a0)) paths = a0.elements.filter(ts.isStringLiteral).map((e) => e.text);
  return { method, paths };
}
function areaOf(st) {
  const c = appCall(st);
  if (!c || !c.paths.length) return null;
  if (c.method === 'use' && c.paths[0] === '/api') return null; // logging middleware stays
  const seg = (c.paths[0].match(/^\/api\/([^/]+)/) || [])[1];
  return seg && AREAS[seg] ? seg : null;
}

const apiLogIdx = body.findIndex((st) => {
  const c = appCall(st);
  return c && c.method === 'use' && c.paths[0] === '/api';
});
if (apiLogIdx < 0) fail('/api logging middleware not found');

const moved = []; // {st, index, area, slot}
body.forEach((st, i) => {
  const area = areaOf(st);
  if (!area) return;
  if (['health', 'media', 'version', 'v2'].includes(area)) return;
  moved.push({ st, index: i, area, slot: i < apiLogIdx ? 'early' : 'main' });
});
const lastMovedIdx = Math.max(...moved.map((m) => m.index));
const mainSlotIdx = lastMovedIdx + 1; // statement before which the main slot is inserted
// no kept app.* statement may sit between moved routes of the main slot except non-overlapping ones
for (let i = apiLogIdx + 1; i < lastMovedIdx; i++) {
  const st = body[i];
  const c = appCall(st);
  if (c && !moved.find((m) => m.index === i)) {
    if (c.method === 'use' || c.method === 'all' || c.paths.some((p) => p.includes('*')))
      fail(`kept middleware between moved routes at line ${lineOf(st.getStart())}`);
  }
}

// ---------- identifier analysis ----------
function usedIdentifiers(node) {
  const used = new Set();
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isMember = p && ts.isPropertyAccessExpression(p) && p.name === n;
      const isKey = p && (ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertySignature(p)) && p.name === n;
      const isQualifiedRight = p && ts.isQualifiedName(p) && p.right === n;
      if (!isMember && !isKey && !isQualifiedRight) used.add(n.text);
    }
    if (ts.isShorthandPropertyAssignment(n)) used.add(n.name.text);
    ts.forEachChild(n, visit);
  };
  visit(node);
  return used;
}
/** text of a statement (with its leading comments) with assignments to core lets turned into setter calls */
function rewriteStatement(st, setterUse) {
  const start = st.getFullStart();
  let text = src.slice(start, st.end);
  const edits = [];
  const visit = (n) => {
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(n.left) &&
      coreLets.has(n.left.text) &&
      !localDecl.has(n.left.text)
    ) {
      if (!ts.isExpressionStatement(n.parent)) fail(`assignment to ${n.left.text} used as a value at line ${lineOf(n.getStart())}`);
      const name = n.left.text;
      setterUse.add(name);
      edits.push({ from: n.getStart() - start, to: n.end - start, text: `${setterName(name)}(${src.slice(n.right.getStart(), n.right.end)})` });
      return;
    }
    if (
      (ts.isBinaryExpression(n) &&
        n.operatorToken.kind > ts.SyntaxKind.EqualsToken &&
        n.operatorToken.kind <= ts.SyntaxKind.LastAssignment &&
        ts.isIdentifier(n.left) &&
        coreLets.has(n.left.text) &&
        !localDecl.has(n.left.text)) ||
      ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) &&
        ts.isIdentifier(n.operand) &&
        coreLets.has(n.operand.text) &&
        !localDecl.has(n.operand.text) &&
        (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken))
    )
      fail(`compound assignment to module state at line ${lineOf(n.getStart())}`);
    ts.forEachChild(n, visit);
  };
  visit(st);
  edits.sort((a, b) => b.from - a.from);
  for (const e of edits) text = text.slice(0, e.from) + e.text + text.slice(e.to);
  return text;
}
const setterName = (n) => 'set' + n[0].toUpperCase() + n.slice(1);

// ---------- import rewriting ----------
function specFor(imp, fromFile) {
  const spec = imp.moduleSpecifier.text;
  if (!spec.startsWith('.')) return spec;
  const abs = path.resolve(path.dirname(SERVER), spec);
  let rel = path.relative(path.dirname(fromFile), abs).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}
function importLines(names, fromFile) {
  const byDecl = new Map();
  for (const n of names) {
    const imp = importNames.get(n);
    if (!imp) continue;
    if (!byDecl.has(imp)) byDecl.set(imp, new Set());
    byDecl.get(imp).add(n);
  }
  const lines = [];
  for (const imp of imports) {
    const used = byDecl.get(imp);
    if (!used) continue;
    const c = imp.importClause;
    const parts = [];
    if (c.name && used.has(c.name.text)) parts.push(c.name.text);
    if (c.namedBindings) {
      if (ts.isNamespaceImport(c.namedBindings)) {
        if (used.has(c.namedBindings.name.text)) parts.push(`* as ${c.namedBindings.name.text}`);
      } else {
        const els = c.namedBindings.elements.filter((e) => used.has(e.name.text)).map((e) => e.getText());
        if (els.length) parts.push(`{ ${els.join(', ')} }`);
      }
    }
    if (parts.length) lines.push(`import ${c.isTypeOnly ? 'type ' : ''}${parts.join(', ')} from "${specFor(imp, fromFile)}";`);
  }
  return lines;
}
function coreImportLine(names, fromFile, setters) {
  const list = [...names].filter((n) => coreNames.has(n) || localTypesToCore.has(n)).sort();
  for (const s of setters) list.push(setterName(s));
  if (!list.length) return [];
  let rel = path.relative(path.dirname(fromFile), path.join(API, 'legacy/core')).split(path.sep).join('/');
  if (!rel.startsWith('.')) rel = './' + rel;
  return [`import { ${[...new Set(list)].sort().join(', ')} } from "${rel}";`];
}

// ---------- build route modules ----------
const groups = new Map(); // module key -> {area meta, items}
for (const m of moved) {
  const [dir, stem, fn] = AREAS[m.area];
  const key = `${dir}/${stem}`;
  if (!groups.has(key)) groups.set(key, { dir, stem, fn: `register${fn}Routes`, items: [], firstIndex: m.index });
  groups.get(key).items.push(m);
}
const ctxNames = new Set();
const localTypesToCore = new Set();
const outFiles = {};
const plan = [];
for (const g of groups.values()) {
  const file = path.join(API, 'modules', g.dir, `${g.stem}.routes.ts`);
  if (fs.existsSync(file)) fail(`${file} exists`);
  const allUsed = new Set();
  const setters = new Set();
  const slots = { early: [], main: [] };
  for (const m of g.items) {
    const used = usedIdentifiers(m.st);
    used.forEach((u) => allUsed.add(u));
    slots[m.slot].push({ m, used, text: rewriteStatement(m.st, setters) });
  }
  const blocks = [];
  for (const slot of ['early', 'main']) {
    const items = slots[slot];
    if (!items.length) continue;
    const locals = new Set();
    for (const it of items)
      for (const u of it.used) {
        const d = localDecl.get(u);
        if (!d || u === 'app') continue;
        if (d.kind === 'type') {
          localTypesToCore.add(u);
          continue;
        }
        if (d.kind === 'let') fail(`route at line ${lineOf(it.m.st.getStart())} uses startServer let ${u}`);
        const regIdx = slot === 'early' ? apiLogIdx : mainSlotIdx;
        if (d.kind !== 'function' && d.index >= regIdx) fail(`${u} (line ${lineOf(d.st.getStart())}) not initialised before the ${slot} slot`);
        locals.add(u);
      }
    locals.forEach((l) => ctxNames.add(l));
    const destructure = locals.size ? `    const { ${[...locals].sort().join(', ')} } = legacyCtx;\n` : '';
    blocks.push(
      `  if (slot === "${slot}") {\n${destructure}` +
        items
          .map((it) => `    // ---- moved from legacy/server.ts line ${lineOf(it.m.st.getStart())}\n` + it.text.replace(/^\n+/, '') )
          .join('\n') +
        `\n  }`
    );
    plan.push(`${g.dir}/${g.stem}.routes.ts [${slot}] ${items.length} route(s), ctx: ${[...locals].join(', ') || '-'}`);
  }
  const typeNames = [...allUsed].filter((u) => localDecl.get(u)?.kind === 'type');
  const header = [
    `// HTTP routes of the "${g.dir}" area, moved verbatim from apps/api/src/legacy/server.ts by`,
    `// scripts/split-legacy-server/split.cjs. Business logic is unchanged.`,
    `import type { Express } from "express";`,
    ...importLines(allUsed, file),
    ...coreImportLine(new Set([...allUsed, ...typeNames]), file, setters),
    `import type { LegacyRouteContext } from "../../legacy/routeContext";`,
    '',
    `export function ${g.fn}(app: Express, legacyCtx: LegacyRouteContext, slot: "early" | "main" = "main"): void {`,
  ];
  outFiles[file] = header.join('\n') + '\n' + blocks.join('\n') + '\n}\n';
}

// ---------- core.ts ----------
const coreFile = path.join(API, 'legacy/core.ts');
const coreSetters = new Set([...coreLets]);
let coreText =
  `// Module-level state and helpers of the legacy server (DB connection, in-memory state cache, persistence),\n` +
  `// moved verbatim from legacy/server.ts by scripts/split-legacy-server/split.cjs. Everything is exported so the\n` +
  `// route modules can use it; module state is changed through the set*() functions at the end of this file.\n`;
coreText += imports.map((i) => src.slice(i.getStart(), i.end)).map((t) => {
  // re-resolve relative specifiers (same folder, so unchanged)
  return t;
}).join('\n') + '\n';
for (const st of coreStatements) {
  let t = src.slice(st.getFullStart(), st.end);
  const isDecl =
    ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isVariableStatement(st) || isTypeDecl(st) || ts.isEnumDeclaration(st);
  const exported = st.modifiers && st.modifiers.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
  if (isDecl && !exported) {
    const off = st.getStart() - st.getFullStart();
    t = t.slice(0, off) + 'export ' + t.slice(off);
  }
  coreText += t;
}
// local interfaces used by routes move to core
const localTypeTexts = [];
for (const n of localTypesToCore) {
  const d = localDecl.get(n);
  localTypeTexts.push('\n' + 'export ' + src.slice(d.st.getStart(), d.st.end).replace(/^\s+/, ''));
}
coreText += '\n\n// ---- interfaces that were declared inside startServer() and are shared with route modules\n' + localTypeTexts.join('\n') + '\n';
coreText +=
  '\n// ---- setters: ES modules cannot assign imported bindings, so route modules call these instead\n' +
  [...coreSetters]
    .sort()
    .map((n) => `export function ${setterName(n)}(value: typeof ${n}): void {\n  ${n} = value;\n}`)
    .join('\n') +
  '\n';

// ---------- new server.ts ----------
const removeIdx = new Set(moved.map((m) => m.index));
for (const n of localTypesToCore) removeIdx.add(localDecl.get(n).index);
const keptSetters = new Set();
const keptTexts = [];
const ctxObject =
  `  // [v2] Helpers of this function that the route modules use (getters, so nothing is read before it exists)\n` +
  `  const legacyRouteCtx = {\n` +
  [...ctxNames].sort().map((n) => `    get ${n}() {\n      return ${n};\n    },`).join('\n') +
  `\n  };\n`;
const groupsInOrder = [...groups.values()].sort((a, b) => a.firstIndex - b.firstIndex);
const slotCalls = (slot) =>
  groupsInOrder
    .filter((g) => g.items.some((m) => m.slot === slot))
    .map((g) => `  ${g.fn}(app, legacyRouteCtx, "${slot}");`)
    .join('\n');
body.forEach((st, i) => {
  if (i === apiLogIdx) {
    keptTexts.push(
      '\n\n' + ctxObject +
        `\n  // [v2] Routes moved to apps/api/src/modules/*/*.routes.ts — registered before the /api logging middleware,\n` +
        `  // exactly where they were before the split\n` +
        slotCalls('early') + '\n'
    );
  }
  if (i === mainSlotIdx) {
    keptTexts.push(`\n\n  // [v2] Routes moved to apps/api/src/modules/*/*.routes.ts (original order kept within each area)\n` + slotCalls('main') + '\n');
  }
  if (removeIdx.has(i)) return;
  keptTexts.push(rewriteStatement(st, keptSetters));
});
const newBody = keptTexts.join('');
const startFnText =
  src.slice(startFn.getFullStart(), startFn.body.getStart() + 1) + newBody + src.slice(body[body.length - 1].end, startFn.end);

// imports for server.ts: whatever the remaining code uses
const serverFile = SERVER;
const tmpSf = ts.createSourceFile('x.ts', startFnText, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
const serverUsed = usedIdentifiers(tmpSf);
const serverText = [
  `// Legacy server bootstrap: middleware, shared helpers and route registration. Module state and persistence live in`,
  `// ./core.ts and the routes in apps/api/src/modules/*/*.routes.ts (split by scripts/split-legacy-server/split.cjs).`,
  ...importLines(serverUsed, serverFile),
  ...coreImportLine(new Set([...serverUsed, ...[...localTypesToCore]]), serverFile, keptSetters),
  ...groupsInOrder.map((g) => `import { ${g.fn} } from "../modules/${g.dir}/${g.stem}.routes";`),
  startFnText,
  '',
  src.slice(startCall.getFullStart(), startCall.end).trim(),
  '',
].join('\n');

const ctxFile = path.join(API, 'legacy/routeContext.ts');
const ctxText =
  `// Helpers created inside startServer() (legacy/server.ts) that the route modules need. They are passed as one\n` +
  `// object so the routes keep their original code; typed loosely on purpose (the legacy code is not strict).\n` +
  `// eslint-disable-next-line @typescript-eslint/no-explicit-any\n` +
  `export type LegacyRouteContext = Record<string, any>;\n`;

console.log(plan.join('\n'));
console.log(`\n${moved.length} route statements moved into ${groups.size} files; ctx helpers: ${ctxNames.size}; ` +
  `types moved to core: ${[...localTypesToCore].join(', ') || '-'}`);
console.log(`server.ts: ${src.split('\n').length} -> ${serverText.split('\n').length} lines; core.ts: ${coreText.split('\n').length} lines`);
if (DRY) process.exit(0);
for (const [f, t] of Object.entries(outFiles)) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, t);
}
fs.writeFileSync(coreFile, coreText);
fs.writeFileSync(ctxFile, ctxText);
fs.writeFileSync(serverFile, serverText);
console.log('written');
