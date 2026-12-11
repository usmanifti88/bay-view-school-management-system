import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildReportExportRows } from '../src/services/reportExport.js';

test('report export rows include finance summary and outstanding dues by grade', () => {
  const rows = buildReportExportRows({
    finance: {
      summary: { total_billed: '45000', outstanding_dues: '12000' },
      outstandingByGrade: [
        { grade_no: 1, outstanding_dues: '7000' },
        { grade_no: 2, outstanding_dues: '5000' }
      ]
    }
  });

  assert.deepEqual(rows, [
    { report: 'finance summary', metric: 'total billed', value: '45000' },
    { report: 'finance summary', metric: 'outstanding dues', value: '12000' },
    { report: 'outstanding dues by grade', grade_no: 1, outstanding_dues: '7000' },
    { report: 'outstanding dues by grade', grade_no: 2, outstanding_dues: '5000' }
  ]);
});
