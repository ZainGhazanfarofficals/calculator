# Employee Training Budget Calculator Architecture

This design implements the [approved scope](product-scope.md) and [stories](user-stories.md). See the [API contract](api-contract.md) and [implementation plan](implementation-plan.md) for endpoint and delivery details.

## Boundaries

- One Next.js App Router page renders an accessible client form using the existing Tailwind and shadcn/ui primitives. Calculate is explicit. Edits mark a prior result as outdated and prevent saving until the current inputs calculate successfully. A delayed calculation cannot be presented as current for edited inputs.
- Thin Route Handlers validate the six inputs with one Zod schema. The calculation handler calls only the validator and domain. Storage handlers independently validate and recalculate a save before it reaches the repository.
- The `calculateTrainingBudget(inputs: TrainingInputs): Calculation` domain function uses Decimal.js at 40 significant digits. It sums exact costs, publishes the total rounded half-up to cents, and derives per-employee cost, remaining budget, and utilization from the published total. The UI formats decimal strings without converting them to binary floating point. The dollar comparison applies even when utilization is `N/A`.
- A server-only MongoDB repository owns snapshots and indexes. A lazy, reused native client bounds operations to about two seconds and clears failed initialization for retry. Calculation requires neither MongoDB nor session configuration. The existing Cache Components and default Node.js runtime stay in place. History is request-time and private, with `Cache-Control: private, no-store`.

## Anonymous session

An initial history request issues a host-only, `HttpOnly`, `SameSite=Lax` session cookie scoped to `/api/scenarios`, with `Secure` on HTTPS. It carries a random 32-byte ID and absolute 24-hour expiry signed with HMAC-SHA-256. `TRAINING_SESSION_SECRET` is generated locally, kept server-side, and kept stable across restarts. The browser must still hold the cookie, and the server checks its signature and expiry on every storage operation. Only the SHA-256 hash of the session ID is stored. An expired save attempt requires a fresh explicit save under the new session.

## Database design

One `training_scenarios` collection uses the existing local Compose MongoDB for assessment review. `MONGODB_URI` and `MONGODB_DB` also support Atlas. No external service or account is required for local review.

| Field                  | Storage and meaning                                                       |
| ---------------------- | ------------------------------------------------------------------------- |
| `_id`                  | MongoDB ObjectId, exposed as a 24-hex scenario ID                         |
| `sessionHash`          | SHA-256 owner identifier, server-side only                                |
| `requestId`            | UUID v4 generated per deliberate save attempt                             |
| `savedAt`, `expiresAt` | BSON dates. Expiry is the owning session's absolute expiry                |
| `inputs`               | Six validated, canonical decimal or integer strings                       |
| `calculation`          | Server-computed snapshot with exact decimal strings, status, and currency |
| `deletedAt`            | BSON date present only after explicit deletion                            |

Unique `(sessionHash, requestId)` protects concurrent retries. An insert-only upsert returns the original snapshot for the same attempt and inputs, and conflicts if the inputs changed. `(sessionHash, savedAt desc, _id desc)` supports the latest-20 history query, and a TTL index on `expiresAt` removes expired records. Every read enforces owner and expiry regardless of the timing of TTL cleanup. Detail retrieval uses the same latest-20 eligibility. Records that fall out of the window remain stored until session expiry.

Deleting a visible snapshot atomically removes its inputs and calculation. History and detail exclude the deletion marker. The marker keeps the original owner, save key, and expiry so a repeated delete succeeds and a delayed save retry cannot restore the payload.

## Failure behavior and release boundaries

Calculation, save, and history have independent UI states. Storage errors retain entered inputs and results, offer a retry, and distinguish unavailable history from an empty list. Browser requests have an eight-second deadline, including time spent waiting on the history lock. A save retry preserves the same request ID when the draft's field values match the unconfirmed attempt. Opening a saved scenario focuses the restored results. Read current cookie data at request time and await dynamic Route Handler params. The initial release keeps accounts, sharing, exports, dashboards, and deployment outside scope.
