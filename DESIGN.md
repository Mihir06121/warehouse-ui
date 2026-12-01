# Warehouse design

The React UI calls the Django REST API over HTTP. Django persists users, tokens, locations, active pallets, movements and shuttle state in SQLite. The warehouse has 25 fixed positions. A1 is a transient transfer point and 24 positions are available for storage.

| Capability | Admin | Auditor | Technician |
|---|---|---|---|
| Map, pallet details, shuttle | Yes | Yes | Yes |
| Load and unload | Yes | | Yes |
| Dashboard | Yes | Yes | |
| Manage auditor and technician accounts | Yes | | |

The API enforces permissions independently of navigation. Django hashes passwords. DRF uses one long-lived token per user, held in browser session storage. Logout, password resets and deactivation revoke the token across sessions. Admin accounts are protected from the management endpoints.

Each pallet occupies one location and has a unique active number and barcode. Barcodes are strings to preserve leading zeros. The server validates quantities and refuses storage in A1. A stock change and its movement record commit in one transaction. Unload requires the currently selected pallet ID to guard against removing a replacement. SQLite has coarser locks than a row-locking database. The API reports contention as a retryable error. The UI refreshes after writes and polls about every 2.5 seconds while visible.

The dashboard spans seven IST calendar days. Today reflects current stock. The prior six show end-of-day capacity, derived by reversing later load and unload events from current occupancy. The first seed inserts five synthetic loads and corresponding pallets in one transaction. Subsequent runs preserve warehouse changes. Shuttle values are read from a single stored record.

The hosted demo uses the same SQLite design on persistent PythonAnywhere storage. Local acceptance uses a separate SQLite database and the evaluator's environment variables. The local suite does not measure simultaneous write contention or verify hosted uptime.

The demo takes shuttle status and battery from seeded database values. Hardware integration, movement animation, and status editing are outside the demo scope.
