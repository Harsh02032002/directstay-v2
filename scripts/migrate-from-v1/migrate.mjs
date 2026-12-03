#!/usr/bin/env node
/**
 * Bulk lift-and-shift of the v1 app (direct_stay_vps) into the v2 layout.
 *
 *   node scripts/migrate-from-v1/migrate.mjs <path-to-v1-checkout> [--dry]
 *
 * - READS the v1 checkout only (never writes to it).
 * - Copies every file listed in mapping.json to its new location.
 * - Rewrites relative imports (static, dynamic, side-effect, export-from, require) so they point at the new
 *   locations. Imports of code that moved to packages/shared become `@directstay/shared/<path>`.
 * - In migrated tests, rewrites string paths such as 'src/components/X.tsx' / 'server.ts' / 'scripts/x.json'.
 * - Writes OLD_TO_NEW_FILE_MAPPING.md and a JSON report of anything it could not resolve.
 *
 * File contents are otherwise copied byte-for-byte (no behaviour change).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const V2 = path.resolve(here, '../..');
const V1 = path.resolve(process.argv[2] || '');
const DRY = process.argv.includes('--dry');
if (!process.argv[2] || !fs.existsSync(path.join(V1, 'server.ts'))) {
  console.error('Usage: node scripts/migrate-from-v1/migrate.mjs <path-to-v1-checkout>');
  process.exit(1);
}

const mapping = JSON.parse(fs.readFileSync(path.join(here, 'mapping.json'), 'utf8'));
const excluded = JSON.parse(fs.readFileSync(path.join(here, 'excluded.json'), 'utf8'));
const SHARED_PREFIX = 'packages/shared/src/';
const CODE_EXT = /\.(tsx?|mjs|cjs|js)$/;
const RESOLVE_EXT = ['', '.ts', '.tsx', '.js', '.mjs', '.cjs', '.json', '.css', '/index.ts', '/index.tsx'];

const unresolved = [];
const rewrites = [];
const toPosix = (p) => p.split(path.sep).join('/');

/** Resolve a relative specifier written in v1 file `fromOld` to a v1 repo-relative path. */
function resolveOld(fromOld, spec) {
  const base = path.posix.join(path.posix.dirname(fromOld), spec);
  for (const ext of RESOLVE_EXT) {
    const cand = path.posix.normalize(base + ext);
    if (Object.prototype.hasOwnProperty.call(mapping, cand)) return cand;
    if (fs.existsSync(path.join(V1, cand)) && fs.statSync(path.join(V1, cand)).isFile()) return cand;
  }
  return null;
}

function newSpecifier(fromNew, targetNew, originalSpec) {
  const keepExt = /\.(css|json|svg|png|jpg|mjs|cjs)$/.test(originalSpec) || /\.tsx?$/.test(originalSpec);
  const stripTs = (p) => (keepExt ? p : p.replace(/\.(tsx?|js)$/, '').replace(/\/index$/, ''));
  if (targetNew.startsWith(SHARED_PREFIX) && !fromNew.startsWith('packages/shared/')) {
    return '@directstay/shared/' + targetNew.slice(SHARED_PREFIX.length).replace(/\.(tsx?|js)$/, '');
  }
  let rel = path.posix.relative(path.posix.dirname(fromNew), targetNew);
  if (!rel.startsWith('.')) rel = './' + rel;
  return stripTs(rel);
}

const IMPORT_RE =
  /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+|\brequire\s*\(\s*|\bexport\s+\*\s+from\s*)(['"])(\.{1,2}\/[^'"\n]*)\2/g;

function rewriteImports(oldPath, newPath, src) {
  return src.replace(IMPORT_RE, (whole, lead, q, spec) => {
    const target = resolveOld(oldPath, spec);
    if (!target) {
      unresolved.push({ file: oldPath, spec, reason: 'cannot resolve in v1' });
      return whole;
    }
    const targetNew = mapping[target];
    if (!targetNew) {
      unresolved.push({ file: oldPath, spec, target, reason: 'target not migrated' });
      return whole;
    }
    const ns = newSpecifier(newPath, targetNew, spec);
    if (ns !== spec) rewrites.push({ file: newPath, from: spec, to: ns });
    return `${lead}${q}${ns}${q}`;
  });
}

/** Tests read sources by path (relative to the repo root): point them at the new files. */
function rewriteTestPaths(src) {
  return src.replace(/(['"`])((?:src\/|scripts\/)[A-Za-z0-9_./-]+|server\.ts)\1/g, (whole, q, p) => {
    const target = mapping[p];
    return target ? `${q}${target}${q}` : whole;
  });
}

function write(rel, data) {
  if (DRY) return;
  const abs = path.join(V2, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, data);
}

let copied = 0;
for (const [oldRel, newRel] of Object.entries(mapping)) {
  const abs = path.join(V1, oldRel);
  if (!fs.existsSync(abs)) {
    unresolved.push({ file: oldRel, reason: 'missing in v1' });
    continue;
  }
  let buf = fs.readFileSync(abs);
  if (CODE_EXT.test(oldRel)) {
    let src = buf.toString('utf8');
    src = rewriteImports(oldRel, newRel, src);
    if (newRel.startsWith('tests/')) src = rewriteTestPaths(src);
    buf = Buffer.from(src, 'utf8');
  }
  write(newRel, buf);
  copied++;
}

// Binary gallery images (public/gallery is what the build serves; root gallery/ holds identical copies)
const galleryDirs = ['public/gallery', 'gallery'];
const galleryCopied = new Set();
for (const dir of galleryDirs) {
  const absDir = path.join(V1, dir);
  if (!fs.existsSync(absDir)) continue;
  for (const name of fs.readdirSync(absDir)) {
    if (!/\.(png|jpe?g|webp|svg)$/i.test(name) || galleryCopied.has(name)) continue;
    write(`apps/web/public/gallery/${name}`, fs.readFileSync(path.join(absDir, name)));
    mapping[`${dir}/${name}`] = `apps/web/public/gallery/${name}`;
    galleryCopied.add(name);
    copied++;
  }
}

// ---------- reports ----------
const byArea = {};
for (const [o, n] of Object.entries(mapping).sort(([a], [b]) => a.localeCompare(b))) {
  const area = n.startsWith('packages/shared')
    ? 'packages/shared'
    : n.startsWith('apps/api')
      ? 'apps/api'
      : n.startsWith('apps/web/src/features/')
        ? 'apps/web features/' + n.split('/')[4]
        : n.startsWith('apps/web')
          ? 'apps/web (shell, data, shared, static)'
          : n.split('/')[0];
  (byArea[area] ||= []).push([o, n]);
}
let md = `# Old → New File Mapping\n\nGenerated by \`scripts/migrate-from-v1/migrate.mjs\` from \`direct_stay_vps\`.\n` +
  `Every v1 file is listed once: either its new location, or why it was not migrated.\n\n` +
  `Files migrated: **${Object.keys(mapping).length}** · not migrated: **${Object.keys(excluded).length}** · ` +
  `imports rewritten: **${rewrites.length}** · unresolved imports: **${unresolved.length}**\n\n`;
for (const area of Object.keys(byArea).sort()) {
  md += `## ${area}\n\n| v1 (old) | v2 (new) |\n|---|---|\n`;
  for (const [o, n] of byArea[area]) md += `| \`${o}\` | \`${n}\` |\n`;
  md += '\n';
}
md += `## Not migrated\n\n| v1 file | reason |\n|---|---|\n`;
for (const [o, r] of Object.entries(excluded).sort()) md += `| \`${o}\` | ${r} |\n`;
md += `\nAlso not migrated: \`public/assets/*\`, \`assets/*\`, \`dist/*\` (build output, untracked).\n`;
write('docs/OLD_TO_NEW_FILE_MAPPING.md', md);
write('scripts/migrate-from-v1/last-run.json', JSON.stringify({ copied, rewrites: rewrites.length, unresolved }, null, 2));

console.log(`copied ${copied} files, rewrote ${rewrites.length} imports, unresolved ${unresolved.length}`);
for (const u of unresolved) console.log('  UNRESOLVED', JSON.stringify(u));
