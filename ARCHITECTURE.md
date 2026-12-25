# Architecture

## Folder map

- `src/main.ts` configures HTTP and Swagger. `src/app.module.ts` wires global providers.
- `src/config` contains configuration keys and Nest provider options.
- `src/database/entities` defines the schema. Subscribers and seeders live in
  `src/database/subscribers` and `src/database/seeds`.
- `src/shared/domain` contains framework-independent types and error data.
- `src/shared/http` owns the HTTP envelope, guards, filters and common decorators.
- `src/shared/auth-context` stores request identity. `src/shared/logger` handles logging.
- Each feature lives under `src/modules/<name>`. Its Nest module wires the adapters.

## Dependencies

- Put business invariants and calculations in `domain`.
- Put use cases, typed failures and interfaces for external operations in `application`.
- Both layers must stay independent of Nest, TypeORM, database code,
  infrastructure and presentation. ESLint checks these imports, including in specs.
- Implement ports in `infrastructure`. Keep repositories with their owning feature.
  Keep transaction boundaries and lock ordering inside the persistence adapter.
- Put controllers, DTOs, Swagger definitions and exception filters in `presentation`.
  Map typed failures to the shared error envelope here.
- Shared code must never import a feature module.

## Adding a feature

Start with a use case and a fake port test. Add domain rules where needed.
Implement the port, then inject the adapter through a factory in the feature module.
Add endpoints and document them in `presentation/<name>.swagger.ts`.
Register the feature in the root module. Use batch as a small example.

## Verification

Run from the repository root with dependencies installed.

```sh
npx --no-install tsc --noEmit
npx --no-install eslint src
npm test -- --maxWorkers=2
```

Keep specs beside the code they exercise. Tests using concrete stores belong in
infrastructure. For HTTP tests use a Nest testing module with fake providers.
Avoid booting the root module in isolated tests because it configures the database
and startup seeders. On systems that block child processes, append `--workerThreads`
to the Jest command.

## Code style

- Do not write comments; use clear English names instead.
- Vietnamese appears only in text shown to users.
- Each account has exactly one role.
