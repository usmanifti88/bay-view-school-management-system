export function buildReportExportRows(reports) {
  return [
    ...(reports.admissions?.byStatusAndGrade ?? []).map((row) => ({
      report: 'admissions by status',
      ...row
    })),
    ...(reports.admissions?.byInquirySource ?? []).map((row) => ({
      report: 'inquiry sources',
      ...row
    })),
    ...(reports.enrolment?.items ?? []).map((row) => ({
      report: 'enrolment',
      ...row
    })),
    ...(reports.finance
      ? Object.entries(reports.finance.summary).map(([metric, value]) => ({
        report: 'finance summary',
        metric: metric.replaceAll('_', ' '),
        value
      }))
      : []),
    ...(reports.finance?.outstandingByGrade ?? []).map((row) => ({
      report: 'outstanding dues by grade',
      ...row
    })),
    ...(reports.payroll?.items ?? []).map((row) => ({
      report: 'payroll',
      ...row
    }))
  ];
}
