# Naming Conventions

> Naming conventions for variables, functions, interfaces, and enums across all apps

These apply across the whole app. Interface and enum prefixes are enforced by ESLint.

## Types / Interfaces

- **Interfaces:** Prefix with `I` — `IUser`, `IDeliveryRule`, `IAppContext`
- **Enums:** Prefix with `E` — `EUserRole`, `EProductStatus`
- **Type aliases:** Prefix with `T` — `TLocale`, `TCreateProductInput`

## Variable Prefixes

- `is` — boolean state/characteristic: `isLoading`, `isBlue`, `isEmbedded`
- `has` — boolean possession: `hasProducts`, `hasExpired`
- `should` — boolean conditional action: `shouldDisplayMessage`, `shouldRefetch`

## Function Naming

Pattern: `prefix? + action + HighContext + LowContext?`

Actions:

- `get` — read/fetch data
- `set` — write/update state
- `reset` — clear state to default
- `remove` — delete from collection
- `delete` — permanent deletion
- `compose` — combine/build values
- `handle` — event callbacks: `handleClickOutside`, `handleSubmit`

Examples: `getUserMessages`, `handleClickOutside`, `shouldDisplayMessage`, `getCheckoutRules`

## File Naming

- Files and folders: kebab-case — `product-list.tsx`, `query-client.ts`
- Zustand stores: `use<Name>Store`; TanStack hooks: `use<Name>Query` / `use<Name>Mutation`; query keys: `<name>Keys`
- Context hooks: suffix with `Context` — `useAppContext()`
- Every folder must have a barrel `index.ts` — import from folder, not individual files. Exception: the Node server in `server/` is imported by file (see `rules/react.md`)
