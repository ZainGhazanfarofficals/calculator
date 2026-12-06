# Employee Training Budget Calculator — Product Scope

**Status:** Product scope approved on 2026-12-06. The approved implementation plan defines session expiry and retention.

## Purpose and users

The calculator estimates expenditure for one proposed employee training session, shows the average cost per employee, and compares the estimate with an allocated budget.

| User             | Situation and problem                                                                                                           | Desired outcome                                                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Training manager | Headcount, duration, or estimated costs change while preparing a training proposal. Reworking the estimate slows down planning. | Recalculate quickly, see what changed the total, and retrieve a saved scenario in the same browser session.                                      |
| Finance reviewer | A proposal needs a spending decision, but a total alone does not show the assumptions or cost drivers.                          | Reconcile the total against the inputs and cost breakdown, see the budget impact, and review the proposal through the existing approval process. |

## First-release capabilities

- Calculate employee time, materials, instructor fees, and total training expenditure.
- Calculate the average expenditure per employee, including a share of the instructor fee.
- Compare expenditure with the allocated budget and show the remaining amount, budget status, and utilization.
- Save a valid calculation explicitly with **Save Scenario** and retrieve previous scenarios in the same anonymous browser session.
- Recover from invalid input and database errors without losing the current form entries.
- Clear the current proposal and calculation. Delete an individual saved scenario from the current session after confirmation.

## Inputs and validation

All ranges are inclusive. Counts must be whole numbers. Hours and USD inputs accept up to two decimal places. Reject missing, invalid, out-of-range, and over-precision values with a message identifying the field. Zero is valid for each cost and the allocated budget.

| Input                       | Accepted values                              |
| --------------------------- | -------------------------------------------- |
| Employee count              | 1–10,000 employees                           |
| Training duration           | 0.01–1,000 hours                             |
| Employee hourly cost        | `$0.00` to `$1,000,000.00` per employee-hour |
| Instructor fee              | `$0.00` to `$1,000,000.00` for the session   |
| Materials cost per employee | `$0.00` to `$1,000,000.00` per employee      |
| Allocated budget            | `$0.00` to `$1,000,000.00`                   |

## Calculation and financial precision

Use USD and exact decimal arithmetic. Round displayed monetary amounts to two decimal places using half-up rounding. Compute the exact cost components first, sum them at full precision, and round that sum once to get the published total expenditure. Derive all budget comparisons and per-employee outputs from this published total.

| Result                    | Rule                                                                                                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee time cost        | Employee count × training duration × employee hourly cost                                                                                                   |
| Materials cost            | Employee count × materials cost per employee                                                                                                                |
| Instructor cost           | One instructor fee for the entire session                                                                                                                   |
| Total expenditure         | Employee time cost + materials cost + instructor cost, rounded to cents                                                                                     |
| Average cost per employee | Rounded total expenditure ÷ employee count, rounded half-up to cents                                                                                        |
| Budget remaining          | Allocated budget − rounded total expenditure                                                                                                                |
| Budget status             | Under budget when the remaining amount is positive, at budget when it is zero, and over budget when it is negative                                          |
| Budget utilization        | Rounded total expenditure ÷ allocated budget × 100, displayed to two decimal places with half-up rounding. Display `N/A` when the allocated budget is zero. |

The dollar comparison still applies when the budget is zero. For example, zero expenditure is at budget, and positive expenditure is over budget. An exact expenditure of `$100.0049` rounds to `$100.00` and is **at budget** against a `$100.00` allocation.

## Saved scenarios and recovery

- **Save Scenario** stores a snapshot of the validated inputs, server-calculated results, currency, and save time. Calculation and form edits alone do not create history entries.
- A server-issued anonymous cookie identifies the browser session. Access lasts while the browser holds the cookie, up to 24 hours from issuance. Only that session can retrieve or delete its saved scenarios.
- Retrieve the latest 20 undeleted saved scenarios for the current session, newest first. Identify them by save time and key inputs, and let users reopen a snapshot to review its original inputs and results.
- Records outside the latest 20 expire with the session. After expiry, MongoDB removes the records through its TTL index.
- **Clear** resets the active proposal, results, and validation messages while keeping saved scenarios. **Delete** removes the selected snapshot's stored inputs and results. The application keeps an expiring save marker so a delayed retry cannot recreate a deleted scenario.
- On validation failure, preserve entered values, explain what to correct, and prevent saving until the inputs are valid.
- Keep calculation available during a database outage. Report a failed save or history load in plain language and allow a retry. Preserve the current result and form entries, confirm saves only after success, and distinguish unavailable history from an empty list.

## Assumptions and scope boundaries

- All participants in a scenario have the same training duration, hourly cost, and per-employee materials cost. The hourly cost is supplied by the user. The instructor fee is a single charge for the session.
- Finance reviews the breakdown through its existing proposal process.
- Out of scope are user accounts, shared links, approval workflows, exports, course catalogs, annual rollups, currency conversion, and separate tax or discount calculations.

The [assignment](assignment.md) requires a locally runnable calculator, product documents, and the original AI session export. The calculator runs locally with optional MongoDB for scenario storage.
