# Calendar Date Handling

Calendar dates in this project are plain strings in `YYYY-MM-DD` format. Follow these rules everywhere — in components, lib helpers, API routes, and tests.

## Storage

Store calendar days as `YYYY-MM-DD` strings in IndexedDB and in all domain types. Never store a `Date` object or a full ISO timestamp for a calendar day.

## Display and parsing

- Display a calendar date with `formatLocalDate` from `lib/types.ts`.
- Parse a `YYYY-MM-DD` string into a local `Date` with `parseLocalDate` from `lib/types.ts`.

## What not to do

- **Never** pass a `YYYY-MM-DD` string directly to `new Date("YYYY-MM-DD")`. The spec treats that form as UTC midnight, which shifts the displayed date one day earlier for anyone in a UTC-negative timezone (the Americas and beyond).
- **Never** use `toISOString()` to derive a calendar day. It returns UTC time, which has the same off-by-one problem.
