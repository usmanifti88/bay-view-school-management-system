export const roles = Object.freeze({
  admissions: ['admissions_officer', 'administrator'],
  administrators: ['administrator'],
  managementRead: ['management', 'administrator'],
  studentRead: [
    'administrator',
    'admissions_officer',
    'teacher',
    'accounts_officer',
    'management',
    'parent'
  ],
  teacherRecords: ['hr_officer', 'administrator', 'management'],
  attendanceRead: ['administrator', 'hr_officer', 'management', 'teacher'],
  attendanceWrite: ['administrator', 'hr_officer'],
  financeRead: ['accounts_officer', 'administrator', 'management', 'parent'],
  financeWrite: ['accounts_officer', 'administrator'],
  reports: [
    'admissions_officer',
    'administrator',
    'hr_officer',
    'accounts_officer',
    'management'
  ]
});
