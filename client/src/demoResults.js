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