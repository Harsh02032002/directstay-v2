import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createMySqlPool, mysqlDatabaseName, type Pool } from './pool';
import { MySqlDocDb } from './docCollection';

const url = process.env.MYSQL_TEST_URL || '';

describe('MySQL docCollection $setOnInsert fast path', { skip: !url && 'MYSQL_TEST_URL is not set' }, () => {
  let pool: Pool;
  let docs: MySqlDocDb;

  before(async () => {
    const dbName = mysqlDatabaseName(url);
    if (!/(test|ci|bench|local)/i.test(dbName)) {
      throw new Error(`Refusing to run test against non-test MySQL database "${dbName}"`);
    }
    pool = createMySqlPool(url);
    docs = new MySqlDocDb(pool, dbName);
  });

  after(async () => {
    await pool?.query('DROP TABLE IF EXISTS `doc_fast_upsert_test`').catch(() => undefined);
    docs?.close();
    await pool?.end();
  });

  test('returns on SELECT 1 hit without SELECT ... FOR UPDATE, falls through on miss, preserves E11000', async () => {
    await pool.query('DROP TABLE IF EXISTS `doc_fast_upsert_test`');
    const col = docs.collection('fast_upsert_test');
    await col.createIndex({ code: 1 }, { unique: true });

    const first = await col.updateOne(
      { _id: 'id-1' },
      { $setOnInsert: { code: 'C1', payload: 'original' } },
      { upsert: true }
    );
    assert.deepEqual(first, {
      acknowledged: true,
      matchedCount: 0,
      modifiedCount: 0,
      upsertedCount: 1,
      upsertedId: 'id-1',
    });

    // Spy on pool.query and pool.getConnection during the repeat hit to prove
    // no transaction / SELECT ... FOR UPDATE is opened when SELECT 1 matches.
    let getConnectionCalls = 0;
    const executedSql: string[] = [];
    const origGetConn = pool.getConnection.bind(pool);
    const origQuery = pool.query.bind(pool);
    (pool as any).getConnection = async (...args: any[]) => {
      getConnectionCalls++;
      return (origGetConn as any)(...args);
    };
    (pool as any).query = async (sql: any, ...rest: any[]) => {
      executedSql.push(typeof sql === 'string' ? sql : String(sql?.sql || ''));
      return (origQuery as any)(sql, ...rest);
    };

    try {
      const repeat = await col.updateOne(
        { _id: 'id-1' },
        { $setOnInsert: { code: 'C1', payload: 'should-not-overwrite' } },
        { upsert: true }
      );
      assert.deepEqual(repeat, {
        acknowledged: true,
        matchedCount: 1,
        modifiedCount: 0,
        upsertedCount: 0,
        upsertedId: null,
      });
    } finally {
      (pool as any).getConnection = origGetConn;
      (pool as any).query = origQuery;
    }

    assert.equal(getConnectionCalls, 0, 'fast path hit must not acquire a transaction connection');
    assert.equal(executedSql.length, 1, 'fast path hit must run only SELECT 1');
    assert.match(executedSql[0], /^SELECT 1 FROM `doc_fast_upsert_test` WHERE `id_key` = \? LIMIT 1$/);
    assert.equal((await col.findOne({ _id: 'id-1' }))?.payload, 'original');

    // Secondary unique-index collision on a distinct _id must still throw E11000.
    await assert.rejects(
      col.updateOne({ _id: 'id-2' }, { $setOnInsert: { code: 'C1', payload: 'dup-code' } }, { upsert: true }),
      (err: any) => err?.code === 11000
    );
  });
});
