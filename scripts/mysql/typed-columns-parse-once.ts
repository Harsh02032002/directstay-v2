/**
 * Typed columns: parse each record's JSON once (opt-in migration, never run automatically).
 *
 * Why: every `pms_*` table keeps the record as LONGTEXT `data` and has 15-25 STORED generated columns
 * (`record_id`, `hotel_f_*` lookups, typed dates/amounts/status). Each of them calls JSON_EXTRACT /
 * JSON_TYPE on the LONGTEXT several times, and MySQL parses the whole text again for every call. Writing
 * one check-in row costs about 1.2 ms of JSON parsing, so a save that rewrites thousands of rows holds
 * the state store for tens of seconds.
 *
 * What it changes: adds `data_json JSON GENERATED ALWAYS AS (CAST(data AS JSON)) VIRTUAL INVISIBLE`
 * and points every generated column at `data_json` instead of `data`. JSON_EXTRACT on a string parses
 * it exactly like CAST(... AS JSON), so the column values stay the same (`--verify` proves it for the
 * rows of this database). `data` itself is not touched, and the column is VIRTUAL, so it takes no
 * disk space. INVISIBLE keeps it out of `SELECT *` and column-less INSERTs.
 *
 * Cost: changing a STORED generated column rebuilds the table (ALGORITHM=COPY, writes to that table wait
 * until it finishes). Run --apply only in a maintenance window with the app stopped and a fresh backup.
 *
 *   npx tsx scripts/mysql/typed-columns-parse-once.ts --mysql <url>              # plan only (read-only)
 *   npx tsx scripts/mysql/typed-columns-parse-once.ts --mysql <url> --verify     # compare old vs new on every row (temporary tables only)
 *       add --corpus 20000 to also compare synthetic records with unusual values in every typed field
 *   npx tsx scripts/mysql/typed-columns-parse-once.ts --mysql <url> --apply --i-have-a-backup
 *   npx tsx scripts/mysql/typed-columns-parse-once.ts --mysql <url> --rollback --i-have-a-backup
 */
import mysql from 'mysql2/promise';

type Row = Record<string, any>;

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const has = (name: string) => process.argv.includes(name);

const PARSED = 'data_json';
const PARSED_DEF = `\`${PARSED}\` json GENERATED ALWAYS AS (cast(\`data\` as json)) VIRTUAL INVISIBLE`;

/** Generated column lines of a SHOW CREATE TABLE output, keyed by column name. */
function generatedColumns(ddl: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of ddl.split('\n')) {
    const m = /^\s+`([^`]+)` .* GENERATED ALWAYS AS .*(STORED|VIRTUAL)( INVISIBLE)?,?$/.exec(line);
    if (m && m[1] !== PARSED) out.set(m[1], line.trim().replace(/,$/, ''));
  }
  return out;
}

const toParsed = (def: string) => def.replace(/\(`data`,/g, `(\`${PARSED}\`,`);
const toText = (def: string) => def.split(`(\`${PARSED}\`,`).join('(`data`,');

async function tables(c: mysql.Connection): Promise<Array<{ name: string; ddl: string; rows: number; mb: number }>> {
  const [list] = await c.query(
    `SELECT TABLE_NAME AS t, TABLE_ROWS AS n, ROUND((DATA_LENGTH + INDEX_LENGTH) / 1048576, 1) AS mb
       FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME LIKE 'pms\\_%' AND TABLE_TYPE = 'BASE TABLE'
      ORDER BY TABLE_NAME`
  );
  const out = [];
  for (const r of list as Row[]) {
    const [[d]] = (await c.query(`SHOW CREATE TABLE \`${r.t}\``)) as any;
    if (!/`data` longtext/i.test(d['Create Table'])) continue;
    out.push({ name: String(r.t), ddl: String(d['Create Table']), rows: Number(r.n || 0), mb: Number(r.mb || 0) });
  }
  return out;
}

function plan(ddl: string) {
  const cols = generatedColumns(ddl);
  const hasParsed = new RegExp(`\\n\\s+\`${PARSED}\` `).test(ddl);
  const onText = [...cols].filter(([, def]) => def.includes('(`data`,'));
  const onParsed = [...cols].filter(([, def]) => def.includes(`(\`${PARSED}\`,`));
  return { cols, hasParsed, onText, onParsed };
}

/** Values that exercise every branch of the generated expressions (types, `$date` wrappers, bad dates, flags). */
const TRICKY: unknown[] = [
  null, '', '  ', 'abc', '  padded  ', 'Ünïcødé ✓', 'x'.repeat(300), 0, -0, 1, -1, 1.5, 1.50, 12.345, 1e3, 1e21, -12345678901.25,
  1234567890.99, 12345678901, '42', ' 42 ', '1.50', '-3.2', '1e3', '12345678901', 'abc1', true, false, 'true', 'TRUE', 'false',
  ' 1 ', '0', '1', 'yes', [], [1, 2], {}, { $date: '2026-12-22T10:20:30.123Z' }, { $date: 1797950449847 }, { $date: '' },
  { nested: 'x' }, '2026-12-22', '2026-12-22T10:20', '2026-12-22T10:20:30', '2026-12-22T10:20:30.5Z', '2026-12-22T10:20:30.123456+05:30',
  '2026-12-22 10:20:30', '2024-02-29', '2023-02-29', '2026-02-31', '2026-13-01', '0000-00-00', 'TBD', '2026-12-22T25:00:00',
  '2026-12-22Tjunk', '20261222', '2026-1-2', ' 2026-12-22', '2026-12-22 ', 'Checked In', 'paid', 'Paid',
];

function corpusRows(ddl: string, n: number): Row[] {
  if (!n) return [];
  const paths = new Set<string>();
  for (const m of ddl.matchAll(/'\$((?:\."[^"]+")+)'/g)) {
    const parts = [...m[1].matchAll(/\."([^"]+)"/g)].map((x) => x[1]);
    if (parts[parts.length - 1] !== '$date') paths.add(parts.join('.'));
  }
  const list = [...paths];
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: Row[] = [];
  for (let i = 0; i < n; i++) {
    const doc: Row = {};
    for (const p of list) {
      if (rnd() < 0.15) continue;
      const v = TRICKY[Math.floor(rnd() * TRICKY.length)];
      const keys = p.split('.');
      let o = doc;
      for (const k of keys.slice(0, -1)) o = o[k] && typeof o[k] === 'object' ? o[k] : (o[k] = {});
      o[keys[keys.length - 1]] = v;
    }
    out.push({ pk: `~corpus-${String(i).padStart(6, '0')}`, hotel_id: null, sort_order: i, data: JSON.stringify(doc) });
  }
  return out;
}

/** Copies every row into two temporary tables (current and parse-once form) and compares all generated columns. */
async function verifyTable(c: mysql.Connection, name: string, ddl: string): Promise<{ rows: number; diff: number; refused: number; columns: number }> {
  const { cols } = plan(ddl);
  const names = [...cols.keys()];
  if (!names.length) return { rows: 0, diff: 0, refused: 0, columns: 0 };
  const strip = (s: string) =>
    s
      .replace(/,\s*CONSTRAINT[^\n]*\n/g, '\n')
      .replace(/CREATE TABLE `[^`]+`/, 'CREATE TEMPORARY TABLE `%T%`');
  const textForm = strip(ddl.split(`(\`${PARSED}\`,`).join('(`data`,')).replace(new RegExp(`\\n\\s+\`${PARSED}\` [^\\n]*,`), '');
  const parsedForm = toParsed(textForm).replace(/(\n\s+`pk` [^\n]*,)/, `$1\n  ${PARSED_DEF},`);
  await c.query('DROP TEMPORARY TABLE IF EXISTS `_v_text`, `_v_parsed`');
  await c.query(textForm.replace('%T%', '_v_text'));
  await c.query(parsedForm.replace('%T%', '_v_parsed'));
  let rows = 0;
  let diff = 0;
  let refused = 0;
  let after = '';
  const corpus = corpusRows(ddl, Number(arg('--corpus') || 0));
  for (;;) {
    let [batch] = (await c.query(`SELECT pk, hotel_id, sort_order, data FROM \`${name}\` WHERE pk > ? ORDER BY pk LIMIT 2000`, [after])) as any;
    if (!batch.length && corpus.length) batch = corpus.splice(0, 2000);
    if (!batch.length) break;
    if (batch[0].pk.startsWith('~corpus')) after = '\uffff';
    else after = batch[batch.length - 1].pk;
    // A row MySQL refuses (strict mode, e.g. an out-of-range amount) must be refused by both forms alike.
    const rejected: Record<string, string[]> = { _v_text: [], _v_parsed: [] };
    for (const t of ['_v_text', '_v_parsed']) {
      const sql = (n: number) => `INSERT INTO \`${t}\` (pk, hotel_id, sort_order, data) VALUES ${Array(n).fill('(?, ?, ?, ?)').join(', ')}`;
      try {
        await c.query(sql(batch.length), batch.flatMap((r: Row) => [r.pk, r.hotel_id, r.sort_order, r.data]));
      } catch {
        for (const r of batch) {
          try {
            await c.query(sql(1), [r.pk, r.hotel_id, r.sort_order, r.data]);
          } catch (e: any) {
            rejected[t].push(`${r.pk}:${e?.code || e?.message}`);
          }
        }
      }
    }
    if (rejected._v_text.join('|') !== rejected._v_parsed.join('|')) {
      diff += Math.max(1, Math.abs(rejected._v_text.length - rejected._v_parsed.length));
      console.log(`  ${name}: rows refused differ (text ${rejected._v_text.length}, parse-once ${rejected._v_parsed.length})`);
    } else if (rejected._v_text.length) {
      refused += rejected._v_text.length;
    }
    rows += batch.length;
    const cond = names.map((n) => `NOT (a.\`${n}\` <=> b.\`${n}\`)`).join(' OR ');
    const [[d]] = (await c.query(`SELECT COUNT(*) AS n FROM \`_v_text\` a JOIN \`_v_parsed\` b ON a.pk = b.pk WHERE ${cond}`)) as any;
    diff += Number(d.n);
    await c.query('DELETE FROM `_v_text`');
    await c.query('DELETE FROM `_v_parsed`');
  }
  await c.query('DROP TEMPORARY TABLE IF EXISTS `_v_text`, `_v_parsed`');
  return { rows, diff, refused, columns: names.length };
}

async function main() {
  const url = arg('--mysql');
  if (!url) throw new Error('--mysql <url> is required');
  const apply = has('--apply');
  const rollback = has('--rollback');
  if ((apply || rollback) && !has('--i-have-a-backup')) {
    throw new Error('--apply / --rollback rebuild tables. Take a backup, stop the app, then add --i-have-a-backup.');
  }
  const c = await mysql.createConnection({ uri: url, multipleStatements: false });
  const [[db]] = (await c.query('SELECT DATABASE() AS d, VERSION() AS v')) as any;
  console.log(`database ${db.d} (MySQL ${db.v})`);
  const list = await tables(c);
  let verifyFailed = false;
  for (const t of list) {
    const p = plan(t.ddl);
    const state = p.onText.length === 0 && p.hasParsed ? 'parse-once' : p.onParsed.length === 0 ? 'text' : 'mixed';
    let line = `${t.name.padEnd(34)} ~${String(t.rows).padStart(7)} rows ${String(t.mb).padStart(7)} MB  ${String(p.cols.size).padStart(2)} generated  form=${state}`;
    if (has('--verify')) {
      const v = await verifyTable(c, t.name, t.ddl);
      line += `  verified ${v.rows} rows: ${v.diff === 0 ? 'identical' : `${v.diff} rows DIFFER`}${v.refused ? ` (${v.refused} refused by MySQL in both forms)` : ''}`;
      if (v.diff) verifyFailed = true;
    }
    console.log(line);
    if (apply && p.onText.length) {
      const started = Date.now();
      const parts = p.hasParsed ? [] : [`ADD COLUMN ${PARSED_DEF} AFTER \`pk\``];
      for (const [, def] of p.onText) parts.push(`MODIFY COLUMN ${toParsed(def)}`);
      await c.query(`ALTER TABLE \`${t.name}\` ${parts.join(', ')}, ALGORITHM=COPY`);
      console.log(`  applied in ${Date.now() - started} ms`);
    }
    if (rollback && (p.onParsed.length || p.hasParsed)) {
      const started = Date.now();
      const parts = p.onParsed.map(([, def]) => `MODIFY COLUMN ${toText(def)}`);
      if (p.hasParsed) parts.push(`DROP COLUMN \`${PARSED}\``);
      await c.query(`ALTER TABLE \`${t.name}\` ${parts.join(', ')}, ALGORITHM=COPY`);
      console.log(`  rolled back in ${Date.now() - started} ms`);
    }
  }
  await c.end();
  if (verifyFailed) {
    console.error('Verification found differences: do not apply.');
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error('❌', e?.message || e);
  process.exitCode = 1;
});
