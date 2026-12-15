# CLAUDE.md

Take-home for a billing role. Graders value readable, maintainable code over volume.
See README.md for architecture and design decisions.

## Rules

- TypeScript strict. No `any`. Every exported function has explicit input and return types.
- API request/response shapes are explicit interfaces in `*.contracts.ts`; zod schemas are typed
  `z.ZodType<Interface>` so they can't drift.
- Money is integer cents (`Cents`). Never do arithmetic on the upstream float `price`.
- Balances change only through `CreditsService.postLedgerEntry`, inside a transaction.
- Ledger, refund and purchase_events rows are append-only. Never UPDATE or DELETE them.
- Never call an upstream API while a DB transaction is open.
- Layering: routes -> service -> repository. Repositories have no business rules.
- `db/schema.ts` must match `db/migrations/*.sql`. Add a new migration file; don't edit old ones.
- Keep it simple. Don't add abstractions, libraries or docs that aren't needed.

## Workflow

- Replace `NotImplementedError` stubs one module at a time: domain -> db -> credits ->
  purchases -> refunds -> worker -> app. Turn the matching `it.todo` tests into real tests.
- Commit after each working step with a clear message (graders read the git history).
- Before committing: `npm run typecheck && npm run lint && npm test`.
- Record any shortcut and its production alternative in README "Trade-offs".

## Commands

`npm run db:up`, `npm run db:migrate`, `npm run dev`, `npm test`, `npm run test:e2e`
