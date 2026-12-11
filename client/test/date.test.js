import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDate, getDateInputValue } from '../src/services/date.js';

test('date-only formatting does not shift to the previous day in a western timezone', () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  try {
    const formatted = formatDate('2026-12-12');
    const expected = new Intl.DateTimeFormat(undefined, { timeZone: 'UTC' })
      .format(new Date(Date.UTC(2026, 11, 12)));
    assert.equal(formatted, expected);
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('date input values use the local calendar day', () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  try {
    assert.equal(getDateInputValue(new Date('2026-12-12T01:00:00Z')), '2026-12-11');
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('CSV dates retain the local calendar day from serialized PostgreSQL DATE values', () => {
  const originalTimezone = process.env.TZ;
  process.env.TZ = 'Asia/Karachi';
  try {
    assert.equal(getDateInputValue(new Date('2026-11-30T19:00:00.000Z')), '2026-12-01');
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});
