-- Sample data for QueryBoard. Safe to run many times: it resets the tables first.
TRUNCATE sample.orders, sample.employees RESTART IDENTITY CASCADE;

INSERT INTO sample.employees (name, department, job_title, salary, hire_date, manager_id) VALUES
  ('Asha Raman',         'Executive',   'CEO',                250000, '2015-03-01', NULL),
  ('Rahul Menon',        'Engineering', 'VP Engineering',     180000, '2016-06-15', 1),
  ('Priya Nair',         'Sales',       'VP Sales',           170000, '2016-09-01', 1),
  ('Karthik Subramanian','Finance',     'Finance Manager',    120000, '2017-02-20', 1),
  ('Divya Krishnan',     'HR',          'HR Manager',          95000, '2018-01-10', 1),
  ('Arjun Patel',        'Marketing',   'Marketing Manager',  105000, '2018-07-23', 1),
  ('Meera Iyer',         'Engineering', 'Senior Engineer',    130000, '2019-04-08', 2),
  ('Vikram Singh',       'Engineering', 'Senior Engineer',    128000, '2019-08-19', 2),
  ('Sneha Reddy',        'Engineering', 'Engineer',            85000, '2021-01-11', 2),
  ('Aditya Kumar',       'Engineering', 'Engineer',            82000, '2022-03-14', 2),
  ('Nisha Das',          'Engineering', 'Junior Engineer',     55000, '2024-07-01', 2),
  ('Rohan Gupta',        'Sales',       'Sales Executive',     70000, '2020-05-18', 3),
  ('Ananya Joshi',       'Sales',       'Sales Executive',     72000, '2020-11-02', 3),
  ('Suresh Babu',        'Sales',       'Sales Executive',     68000, '2021-09-27', 3),
  ('Lakshmi Pillai',     'Sales',       'Sales Associate',     48000, '2023-02-06', 3),
  ('Farhan Ali',         'Marketing',   'Content Strategist',  62000, '2021-06-14', 6),
  ('Pooja Shah',         'Marketing',   'Designer',            58000, '2022-10-03', 6),
  ('Manoj Verma',        'Finance',     'Accountant',          64000, '2020-08-24', 4),
  ('Kavya Rao',          'Finance',     'Analyst',             59000, '2023-05-15', 4),
  ('Imran Sheikh',       'HR',          'Recruiter',           52000, '2022-12-05', 5);

-- 120 orders, generated with simple arithmetic so the data is the same every time.
INSERT INTO sample.orders
  (employee_id, customer_name, product, quantity, unit_price, order_date, status)
SELECT
  (ARRAY[12, 13, 14, 15, 3])[(n % 5) + 1],
  (ARRAY['Acme Corp', 'Globex', 'Initech', 'Umbrella Ltd', 'Hooli',
         'Stark Industries', 'Wayne Enterprises', 'Wonka Foods'])[(n % 8) + 1],
  (ARRAY['Laptop', 'Monitor', 'Keyboard', 'Mouse', 'Headset',
         'Webcam', 'Docking Station'])[(n % 7) + 1],
  (n * 7 % 9) + 1,
  (ARRAY[1200.00, 350.00, 80.00, 25.00, 110.00, 70.00, 240.00])[(n % 7) + 1],
  DATE '2026-01-01' + ((n * 13) % 330),
  (ARRAY['completed', 'completed', 'completed', 'completed', 'completed',
         'completed', 'pending', 'pending', 'cancelled'])[(n % 9) + 1]
FROM generate_series(1, 120) AS n;