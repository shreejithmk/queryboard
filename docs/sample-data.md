# Sample data

QueryBoard ships with practice data in the `sample` schema. Load it with:

```bash
cd server
npm run migrate up
npm run seed
```

`npm run seed` is safe to run many times. It resets the tables first.

## sample.employees (20 rows)
| Column | Type | Notes |
|---|---|---|
| id | integer | Primary key |
| name | varchar | |
| department | varchar | Executive, Engineering, Sales, Finance, HR, Marketing |
| job_title | varchar | |
| salary | numeric | |
| hire_date | date | |
| manager_id | integer | Points to `sample.employees.id` (NULL for the CEO) |

## sample.orders (120 rows)
| Column | Type | Notes |
|---|---|---|
| id | integer | Primary key |
| employee_id | integer | The salesperson, points to `sample.employees.id` |
| customer_name | varchar | |
| product | varchar | |
| quantity | integer | Greater than 0 |
| unit_price | numeric | |
| order_date | date | During 2026 |
| status | varchar | `completed`, `pending` or `cancelled` |

## Example queries
```sql
-- Highest paid employees
SELECT name, department, salary
FROM sample.employees
ORDER BY salary DESC
LIMIT 5;

-- Revenue per salesperson (completed orders only)
SELECT e.name, SUM(o.quantity * o.unit_price) AS revenue
FROM sample.employees e
JOIN sample.orders o ON o.employee_id = e.id
WHERE o.status = 'completed'
GROUP BY e.name
ORDER BY revenue DESC;

-- Each employee with their manager
SELECT e.name AS employee, m.name AS manager
FROM sample.employees e
LEFT JOIN sample.employees m ON m.id = e.manager_id;
```