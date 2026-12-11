import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serializeCsvRows } from '../src/services/csv.js';

test('CSV export normalizes date columns while preserving exact calendar dates', () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = 'Asia/Karachi';
  try {
    const csv = serializeCsvRows([{
      month_start: '2026-11-30T19:00:00.000Z',
      issue_date: '2026-11-30T19:00:00.000Z',
      due_date: '2027-01-31',
      amount: '23000.00'
    }]);

    assert.equal(
      csv,
      '"month_start","issue_date","due_date","amount"\r\n"2026-12-01","2026-12-01","2027-01-31","23000.00"'
    );
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});
