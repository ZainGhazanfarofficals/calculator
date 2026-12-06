# User Stories with Acceptance Criteria

Roles are defined in [App Roles](app-roles.md) and jobs in [Jobs To Be Done](jobs-to-be-done.md). The examples below apply the [approved product scope](product-scope.md). Expected results are calculated independently from the input figures.

The Product Owner accepted stories S-1 through S-9 on December 7, 2026. The [traceability matrix](traceability-matrix.md) records their verification.

**Baseline proposal.** 12 employees, 2.50 hours, `$48.75` hourly cost, `$275.25` instructor fee, `$15.40` in materials per employee, and a `$2,500.00` budget.

## User Story S-1 (serves J-1, Implemented)

As a Training Manager, I want to calculate and revise a training estimate from my proposal inputs, so that I can plan expenditure as the assumptions change.

- **AC-01.** Given the baseline proposal, when I calculate it, then I see employee time of `$1,462.50`, materials of `$184.80`, an instructor cost of `$275.25`, total expenditure of `$1,922.55`, and an average of `$160.21` per employee.
- **AC-02.** Given I have calculated the baseline proposal, when I change the count from 12 to 15 and recalculate, then I see employee time of `$1,828.13`, materials of `$231.00`, the same `$275.25` instructor fee, total expenditure of `$2,334.38`, and an average of `$155.63` per employee. The remaining budget is `$165.62` and utilization is `93.38%`.
- **AC-03.** Given 10,000 employees, 1,000 hours, and `$1,000,000.00` in each of the four monetary inputs, when I calculate, then all inputs are accepted. I see employee time of `$10,000,000,000,000.00`, materials of `$10,000,000,000.00`, an instructor cost of `$1,000,000.00`, total expenditure of `$10,010,001,000,000.00`, and an average of `$1,001,000,100.00` per employee. The proposal is over budget with `−$10,010,000,000,000.00` remaining and `1,001,000,100.00%` utilization.

## User Story S-2 (serves J-2, Implemented)

As a Training Manager, I want to see which figures need correction and keep my other entries, so that I can finish a valid estimate without re-entering the proposal.

- **AC-04.** Given the baseline proposal with exactly one field left blank, when I attempt to calculate, then the missing field is identified as required, the other inputs are retained, and no result is produced for the incomplete proposal. Run this case separately for employee count, duration, hourly cost, instructor fee, materials per employee, and allocated budget.
- **AC-05.** Given a calculation submission with `abc` in the hourly cost field and the other inputs from the baseline proposal, when it is validated, then it reports a numeric input error for hourly cost and produces no result for that submission.
- **AC-06.** Given the baseline proposal with an employee count of `1.5`, when I attempt to calculate, then employee count is identified as requiring a whole number, the other values are retained, and the proposal cannot be saved.
- **AC-07.** Given the baseline proposal with employee count set to `0` or `10001` in separate attempts, when I calculate, then each value is rejected with an employee count error identifying the allowed range of 1–10,000, and neither submission produces a result.
- **AC-08.** Given the baseline proposal with duration set to `0`, `1000.01`, or `1.001` hours in separate attempts, when I calculate, then duration is identified as invalid. The first two values violate the inclusive 0.01–1,000 range and the third exceeds two decimal places. No result is produced for any of the three submissions.
- **AC-09.** Given one monetary field of the baseline proposal is replaced with `-0.01`, `1000000.01`, or `0.001`, when I calculate each variant separately for hourly cost, instructor fee, materials per employee, and allocated budget, then the affected field is identified. Values below zero or above `$1,000,000.00` are rejected as out of range, and `0.001` is rejected for excess precision. No invalid value is rounded into acceptance.
- **AC-10.** Given the baseline proposal failed validation only because employee count was `1.5`, when I correct it to `12` and recalculate, then the count error clears and the retained inputs produce `$1,922.55` total expenditure and `$160.21` per employee.

## User Story S-3 (serves J-4, Implemented)

As a Finance Reviewer, I want to see the cost components and average per employee with consistent cent rounding, so that I can reconcile the estimate against its assumptions.

- **AC-11.** Given 1 employee, `0.01` hours, an hourly cost of `$0.49`, zero instructor and materials costs, and a `$1.00` budget, when I calculate, then exact employee time of `$0.0049` displays as `$0.00`. The published total and average per employee are both `$0.00`.
- **AC-12.** Given 1 employee, `0.01` hours, an hourly cost of `$0.50`, zero instructor and materials costs, and a `$1.00` budget, when I calculate, then exact employee time of `$0.005` displays as `$0.01`. The published total and average per employee are both `$0.01`.
- **AC-13.** Given 2 employees, `0.01` hours, an hourly cost of `$0.49`, zero instructor and materials costs, and a `$0.03` budget, when I calculate, then the exact total of `$0.0098` is published as `$0.01`. The average per employee is `$0.01` because the published total divided by 2 is `$0.005`, which rounds half-up. The remaining budget is `$0.02` and utilization is `33.33%`.

## User Story S-4 (serves J-5, Implemented)

As a Finance Reviewer, I want to see how the estimate compares with the allocated budget, so that I can tell whether the proposal needs more funding or revised costs.

- **AC-14.** Given the baseline proposal, when I compare the expenditure with its budget, then I see **Under budget**, `$577.45` remaining, and `76.90%` utilization.
- **AC-15.** Given 1 employee, `0.01` hours, an hourly cost of `$0.49`, a `$100.00` instructor fee, zero materials cost, and a `$100.00` allocation, when I calculate, then the exact expenditure of `$100.0049` is published as `$100.00`. I see **At budget**, `$0.00` remaining, and `100.00%` utilization.
- **AC-16.** Given 1 employee, `0.01` hours, an hourly cost of `$0.50`, a `$100.00` instructor fee, zero materials cost, and a `$100.00` allocation, when I calculate, then the exact expenditure of `$100.005` is published as `$100.01`. I see **Over budget**, `−$0.01` remaining, and `100.01%` utilization.
- **AC-17.** Given 1 employee, `0.01` hours, and zero for all four monetary inputs, when I calculate, then the minimum count and duration and all zero monetary values are accepted. I see `$0.00` total, `$0.00` per employee, **At budget**, `$0.00` remaining, and utilization of `N/A`.
- **AC-18.** Given 1 employee, `0.01` hours, an hourly cost of `$0.50`, and zero for the other monetary inputs, when I calculate, then I see `$0.01` expenditure, **Over budget**, `−$0.01` remaining, and utilization of `N/A`.

## User Story S-5 (serves J-3, Implemented)

As a Training Manager, I want to save a valid estimate deliberately, so that I can return to the original inputs and figures later.

- **AC-19.** Given a session with no saved scenarios, when I calculate the baseline proposal, change the count to 15, and recalculate without selecting **Save Scenario**, then history remains empty and no scenario is written to MongoDB for that session.
- **AC-20.** Given the calculated baseline proposal in a browser session and an available local test MongoDB, when I select **Save Scenario**, then exactly one snapshot is stored for the owning anonymous session. It contains the six baseline inputs, ISO currency code `USD`, a save timestamp, and server-calculated results including `$1,922.55` total, `$160.21` per employee, `$577.45` remaining, and `76.90%` utilization. Success is shown after the write succeeds.
- **AC-21.** Given a save submission with a count of `1.5` and otherwise valid baseline inputs, when the server processes it, then the submission is rejected with an employee count validation message, no scenario is written, and no save success is shown.

## User Story S-6 (serves J-3, Implemented)

As a Training Manager, I want to retrieve my recent scenarios in my browser session, so that I can resume planning and review the original estimates privately.

- **AC-22.** Given I saved the baseline proposal in the current session, when I calculate a version with 15 employees without saving it, reload, and reopen the saved proposal using the same server-issued cookie, then the saved scenario still shows 12 employees, the original remaining inputs, and `$1,922.55` total expenditure.
- **AC-23.** Given the same session successfully saved 21 scenarios in sequence at distinct times, when I open history, then it shows exactly saves 21 through 2 in that order, identifies each by save time and key inputs, and excludes save 1 from the list.
- **AC-24.** Given browser session A has a saved proposal and browser session B has no saves, when B loads history with its own cookie, then B sees empty history and no details from A. A can still retrieve its proposal using its own cookie.
- **AC-25.** Given a saved proposal belongs to browser session A and its identifier is known, when a scenario retrieval is attempted without A's cookie in separate cases using no session cookie and using B's cookie, then neither attempt returns the scenario or any of its details.

## User Story S-7 (serves J-3, Implemented)

As a Training Manager, I want to keep calculating and retry history operations when storage is unavailable, so that I can continue planning and recover my records when service returns.

- **AC-26.** Given MongoDB is unavailable and the baseline inputs are entered, when I calculate, then I see `$1,922.55` total expenditure, `$160.21` per employee, and `$577.45` remaining without waiting for storage to recover.
- **AC-27.** Given the baseline proposal has been calculated and MongoDB is unavailable before any save can be written, when I select **Save Scenario**, then I see that saving failed and can be retried. The inputs and `$1,922.55` result remain and no success is shown. After MongoDB recovers, when I retry successfully, then one new snapshot appears in history with the baseline inputs and `$1,922.55` total.
- **AC-28.** Given the current session has a saved baseline scenario and MongoDB becomes unavailable, when I request history, then I see a retryable history error distinct from an empty history, with current inputs and calculations preserved. After MongoDB recovers, when I retry, then I see the saved scenario with its `$1,922.55` total.

## User Story S-8 (serves J-1, Implemented)

As a Training Manager, I want to clear my current proposal, so that I can start a new estimate without carrying over figures from the previous one.

- **AC-29.** Given a calculated or invalid proposal and existing saved history, when I select **Clear**, then all six fields, the result, and validation messages clear. Focus returns to employee count, saving is disabled, and the saved history remains available.
- **AC-30.** Given a calculation is pending, when I clear and calculate a new proposal, then the earlier response cannot replace the new proposal's result. The 15-employee baseline variant still shows `$2,334.38`.

## User Story S-9 (serves J-3, Implemented)

As a Training Manager, I want to remove an obsolete saved estimate, so that I can find the proposals that still matter.

- **AC-31.** Given the 12- and 15-employee estimates are saved, when I cancel deleting the 12-employee estimate, then both remain. When I confirm deletion, then only the 15-employee estimate remains after reload and the current calculation is preserved.
- **AC-32.** Given a visible snapshot belongs to session A, when session B or an unauthenticated caller attempts deletion, then the API returns `404`. An origin mismatch returns `403`. When A confirms deletion, then the stored inputs and results are removed, repeating the deletion returns success, and replaying the original save attempt cannot restore the scenario.
- **AC-33.** Given storage fails during deletion, when I confirm, then the dialog presents a retryable error and keeps the estimate in view. After storage recovers, confirming again removes the selected estimate.

## Resolved implementation decisions

- **Local review.** The assignment requires local startup without a paid account, API key, or cloud service. The approved MongoDB scope is compatible through local MongoDB for save and retrieval. Calculation remains available without MongoDB. MongoDB Atlas is optional for review.
- **Finance handoff.** Finance can reproduce or reconcile figures supplied through the existing proposal process. Cross-session access to stored proposals would conflict with the approved session boundary and is outside these stories.
- **Session expiration and retention.** The anonymous session is eligible for up to 24 hours. The latest 20 undeleted snapshots are available during that period. Older snapshots expire with the session.
- **Recalculation timing.** Calculation is explicit. Editing marks the previous result outdated and disables saving until the current proposal calculates successfully.
- **Unconfirmed save outcomes.** Retrying the same save uses its original request ID. If MongoDB completed the first write, the retry returns the existing snapshot.
