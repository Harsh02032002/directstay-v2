/**
 * fromDocJson skips the reviver for text that cannot hold a {"$date"} / {"$binary"} wrapper; the result must be the
 * same as always running the reviver.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromDocJson, toDocJson } from './ejson';

// Reference: the decoder as it was (reviver on every parse)
function reviver(_key: string, value: any) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 1) {
      if (keys[0] === '$date') return value.$date === null ? new Date(NaN) : new Date(value.$date);
      if (keys[0] === '$binary' && typeof value.$binary === 'string') return Buffer.from(value.$binary, 'base64');
    }
  }
  return value;
}
const reference = (text: string) => JSON.parse(text, reviver);

test('fromDocJson returns the same value as a reviver parse, for plain and wrapped documents', () => {
  const texts = [
    '{"id":"BK-1","hotelId":"h1","amount":1200.5,"tags":["a","b"],"nested":{"x":null,"y":[1,{"z":true}]}}',
    toDocJson({ id: 'D1', createdAt: new Date('2026-01-02T03:04:05.678Z'), blob: Buffer.from('hi') }),
    '{"id":"S1","note":"costs $date and $binary in text only"}',
    '{"when":{"\\u0024date":"2026-04-06T10:00:00.000Z"}}',
    '{"when":{"$da\\u0074e":"2026-04-06T10:00:00.000Z"}}',
    '{"bin":{"$bin\\u0061ry":"aGk="}}',
    '{"name":"caf\\u00e9 \\ud83d\\ude00","ctl":"a\\u0001b"}',
    '{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}}}',
    '{"two":{"$date":"2026-01-01","extra":1},"arr":[{"$date":"2026-01-01"}]}',
    '[]', '"text"', '42', 'null', 'true',
  ];
  for (const t of texts) {
    assert.deepEqual(fromDocJson(t), reference(t), t);
    assert.deepEqual(fromDocJson(Buffer.from(t, 'utf8')), reference(t), `buffer: ${t}`);
  }
  assert.ok(fromDocJson<any>(texts[3]).when instanceof Date, 'escaped "$date" key still becomes a Date');
  assert.ok(fromDocJson<any>(texts[4]).when instanceof Date);
  assert.ok(Buffer.isBuffer(fromDocJson<any>(texts[5]).bin));
  const proto = fromDocJson<any>(texts[7]);
  assert.ok(Object.prototype.hasOwnProperty.call(proto, '__proto__'), '__proto__ stays an own key');
  assert.equal(({} as any).polluted, undefined);
  const invalid = fromDocJson<any>(toDocJson({ bad: new Date(NaN) })).bad;
  assert.ok(invalid instanceof Date && Number.isNaN(invalid.getTime()), 'invalid dates round-trip as invalid Dates');
  assert.equal(fromDocJson(null), null);
  assert.equal(fromDocJson(undefined), null);
});
