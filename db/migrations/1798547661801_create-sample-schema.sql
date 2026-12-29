-- Up Migration
CREATE SCHEMA sample;

CREATE TABLE sample.employees (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  department VARCHAR(50) NOT NULL,
  job_title VARCHAR(100) NOT NULL,
  salary NUMERIC(10, 2) NOT NULL,
  hire_date DATE NOT NULL,
  manager_id INTEGER REFERENCES sample.employees(id)
);

CREATE TABLE sample.orders (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id INTEGER NOT NULL REFERENCES sample.employees(id),
  customer_name VARCHAR(100) NOT NULL,
  product VARCHAR(100) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(10, 2) NOT NULL,
  order_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL
    CHECK (status IN ('completed', 'pending', 'cancelled'))
);

CREATE INDEX orders_employee_id_idx ON sample.orders (employee_id);

-- Down Migration
DROP SCHEMA sample CASCADE;