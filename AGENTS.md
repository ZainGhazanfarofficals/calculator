<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# KnowledgeCity Take-Home Assessment

## Project objective

Build an Employee Training Budget Calculator using Next.js,
TypeScript, Tailwind CSS, shadcn/ui, MongoDB, Zod and Decimal.js.

The human is the Product Owner and Technical Delivery Lead.
Codex acts as the engineering implementation agent.

## Source of truth

Read the following documents before implementing features:

- docs/assignment.md
- docs/product-scope.md
- docs/app-roles.md
- docs/jobs-to-be-done.md
- docs/user-stories.md
- docs/architecture.md
- docs/implementation-plan.md
- docs/api-contract.md

Approved product requirements take precedence over
implementation convenience.

## Development methodology

- Use the Superpowers development methodology.
- Do not implement functionality before requirements approval.
- Follow strict Test-Driven Development.
- Write a failing behavioral test before production code.
- Execute the test and verify the expected failure.
- Stop at the RED approval checkpoint when instructed.
- Implement the minimum correct solution.
- Refactor only after the tests pass.
- Run regression tests after every refactoring.
- Never weaken tests to make defective code pass.
- Never skip tests to hide failures.
- Never change approved acceptance criteria without approval.

## Architecture

- Use Next.js App Router and Route Handlers.
- Separate domain logic from presentation and persistence.
- Use pure TypeScript functions for business calculations.
- Use Decimal.js for financial calculations.
- Use Zod for input validation.
- Validate all API requests on the server.
- Never trust client-supplied financial results.
- Use the native MongoDB driver.
- Reuse database connections.
- Support local MongoDB and MongoDB Atlas.
- Calculation must not depend on database availability.

## Security

- Never expose database credentials to the browser.
- Never read or print secret-bearing environment files.
- Never commit credentials.
- Never use production databases for automated tests.
- Restrict saved scenarios to their anonymous browser session.
- Validate and limit incoming request payloads.
- Do not expose internal exception details to users.
- Do not introduce unnecessary external dependencies.

## Quality assurance

- Map every acceptance criterion to verification evidence.
- Include normal, invalid, boundary and recovery cases.
- Use Vitest for unit and integration tests.
- Use Playwright for API and browser tests.
- Run accessibility checks.
- Run lint, typecheck, tests and build before release.
- Report actual results and unresolved defects.
- Never fabricate test results or coverage reports.
- Mark a story Implemented only after verification.

## Change management

- Do not expand product scope without approval.
- Do not commit or push without explicit approval.
- Do not merge branches without explicit approval.
- Do not deploy without explicit approval.
- Explain significant architectural decisions and tradeoffs.

## Documentation

- Maintain requirements traceability.
- Keep README instructions reproducible.
- Document assumptions and known limitations.
- Record AI tools and actual models used.
- Document manually created or edited code and configuration.

## Session evidence

- Preserve original AI session transcripts.
- Do not generate synthetic conversation transcripts.
- Do not rewrite original prompts or responses.

## Definition of Done

A user story is complete only when:

1. Its requirements are approved.
2. Its acceptance criteria are covered.
3. Its implementation is complete.
4. Its tests pass.
5. Relevant regression tests pass.
6. No blocking defect remains.
7. Verification evidence is recorded.
8. The Product Owner accepts the result.
