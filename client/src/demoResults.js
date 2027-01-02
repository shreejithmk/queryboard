// TEMPORARY: sample results for building the table before the Run button exists.
// This file is deleted on Day 26.

export const DEMO_RESULTS = {
  normal: {
    columns: [
      'name',
      'department',
      'salary',
      'hire_date',
      'manager_id',
      'active',
      'note',
    ],
    rows: [
      ['Asha Raman', 'Executive', '250000.00', '2015-03-01', null, true, null],
      [
        'Rahul Menon',
        'Engineering',
        '180000.00',
        '2016-06-15',
        1,
        true,
        'Leads the platform and infrastructure teams across all regions and time zones',
      ],
      ['Priya Nair', 'Sales', '170000.00', '2016-09-01', 1, true, null],
      [
        'Meera Iyer',
        'Engineering',
        '130000.00',
        '2019-04-08',
        2,
        false,
        { team: 'core', level: 'senior' },
      ],
      ['Rohan Gupta', 'Sales', '70000.00', '2020-05-18', 3, true, null],
      ['Nisha Das', 'Engineering', '55000.00', '2024-07-01', 2, true, null],
    ],
    truncated: false,
    durationMs: 3.4,
  },
  empty: {
    columns: ['name', 'salary'],
    rows: [],
    truncated: false,
    durationMs: 1.2,
  },
  truncated: {
    columns: ['n', 'square'],
    rows: Array.from({ length: 500 }, (_, i) => [i + 1, String((i + 1) ** 2)]),
    truncated: true,
    durationMs: 12.8,
  },
  noResultSet: {
    columns: [],
    rows: [],
    truncated: false,
    durationMs: 0.4,
  },
}


// TEMPORARY: sample errors, in the same shape the API will return. Deleted on Day 26.
export const DEMO_ERRORS = {
  syntax: {
    sql: 'SELEC name, salary\nFROM sample.employees',
    error: {
      message: 'syntax error at or near "SELEC"',
      code: '42601',
      position: 1,
    },
  },
  table: {
    sql: 'SELECT name, salary\nFROM employes\nORDER BY salary;',
    error: {
      message: 'relation "employes" does not exist',
      code: '42P01',
      position: 26,
    },
  },
  column: {
    sql: 'SELECT nme FROM employees',
    error: {
      message: 'column "nme" does not exist',
      code: '42703',
      position: 8,
      hint: 'Perhaps you meant to reference the column "employees.name".',
    },
  },
  readOnly: {
    sql: 'DELETE FROM sample.employees',
    error: {
      message: 'cannot execute DELETE in a read-only transaction',
      code: '25006',
    },
  },
  timeout: {
    sql: 'SELECT pg_sleep(10)',
    error: {
      message: 'Query took longer than 5000 ms and was cancelled',
      status: 408,
    },
  },
  validation: {
    sql: 'SELECT 1; SELECT 2',
    error: {
      message: 'Run one statement at a time',
    },
  },
}