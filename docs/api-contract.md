# Employee Training Budget Calculator API Contract

See the [architecture and database design](architecture.md) and [approved scope](product-scope.md).

## Shared inputs and results

`TrainingInputs` contains these six required strings:

| Field                      | Inclusive range  |
| -------------------------- | ---------------- |
| `employeeCount`            | Integer 1–10,000 |
| `trainingHours`            | 0.01–1,000 hours |
| `employeeHourlyCost`       | USD 0–1,000,000  |
| `instructorFee`            | USD 0–1,000,000  |
| `materialsCostPerEmployee` | USD 0–1,000,000  |
| `allocatedBudget`          | USD 0–1,000,000  |

Accept trimmed plain decimal strings including `.50`; count must contain digits only. Reject blanks, exponent notation, separators, unknown fields, out-of-range values, and more than two fractional digits. Normalize count to canonical digits and other fields to fixed-two-decimal strings. POST bodies must be JSON of at most 4 KiB, including requests without a `Content-Length` header.

`Calculation` has `currency: "USD"`, `employeeTimeCost`, `materialsCost`, `instructorCost`, `totalExpenditure`, `costPerEmployee`, `budgetRemaining`, `budgetUtilizationPercent`, and `budgetStatus`. Amounts and percentages are fixed-two-decimal strings, utilization is `null` for zero budget, and status is `"under"`, `"at"`, or `"over"`.

`Scenario` contains `id`, ISO timestamp `savedAt`, `inputs`, and `calculation`. A history summary contains `id`, `savedAt`, `employeeCount`, `trainingHours`, and `totalExpenditure`.

## Routes

| Method and path              | Input                                                    | Successful response                                                                                                                                                                |
| ---------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/calculate`        | `{ inputs }`                                             | `200 { calculation }`. No cookie or storage dependency.                                                                                                                            |
| `GET /api/scenarios`         | Cookie, when available                                   | `200 { items }`. For a missing, invalid, or expired cookie, issue a new session and return `[]` without accessing MongoDB. Otherwise return up to 20 owned summaries newest first. |
| `POST /api/scenarios`        | Valid cookie and `{ inputs, requestId }`, with a UUID v4 | `201 { scenario }` for a new save, `200 { scenario }` when replaying the same attempt and validated inputs. Recompute results server-side.                                         |
| `GET /api/scenarios/[id]`    | Valid cookie and 24-hex ID                               | `200 { scenario }` if the snapshot belongs to the session and is in the latest 20.                                                                                                 |
| `DELETE /api/scenarios/[id]` | Valid cookie and 24-hex ID, without a request body       | `204` after removing a snapshot in the owner's latest 20. Retrying a completed delete in the same session also returns `204`.                                                      |

Storage routes return `Cache-Control: private, no-store`. Save and delete reject a mismatched `Origin` when present. The API does not accept financial results from the caller.

Save request UUIDs are case-insensitive. New snapshots store the ID in lowercase, and older variants resolve to their existing snapshot or deletion marker.

## Errors

Errors use `{ error: { code, message, fieldErrors? } }`. When present, `fieldErrors` maps an input name to its first actionable message. Storage and unexpected errors omit internal details.

| Status                    | Condition                                                                                                        |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `400`                     | Malformed JSON                                                                                                   |
| `403`                     | Mismatched save or delete origin                                                                                 |
| `404`                     | Bad ID, missing snapshot, missing or foreign session, or snapshot outside the history window on detail or delete |
| `409 SESSION_REQUIRED`    | Save without a usable session                                                                                    |
| `409 SAVE_CONFLICT`       | Save key replayed with different normalized inputs                                                               |
| `409 SCENARIO_DELETED`    | Save key belongs to an explicitly deleted snapshot                                                               |
| `413`                     | JSON body exceeds 4 KiB                                                                                          |
| `415`                     | Unsupported content type                                                                                         |
| `422`                     | Inputs or request shape fail validation                                                                          |
| `503 STORAGE_UNAVAILABLE` | Retryable storage failure                                                                                        |
| `500`                     | Unexpected failure                                                                                               |
