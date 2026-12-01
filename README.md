# Warehouse UI

React, TypeScript, Vite and Material UI. The initial scaffold was checked with Node.js 26 and npm 12.

```sh
npm install
npm start
npm run build
```

Vite defaults to `http://127.0.0.1:5173`. Set `HOST` and `PORT` to change the bind address. Set `VITE_API_BASE_URL` to the API origin and visit `/login` with an account seeded by the API.

After applying API migrations and running `seed_demo`, sign in and open Warehouse to see live API data. Select a cell to see its status and any stored pallet's details. Admins and technicians can load a free location or unload the selected pallet. The map refreshes after a write, about every 2.5 seconds while visible, and when the tab becomes visible again.

Shuttle displays the current database record for all roles. The Dashboard shows seven days of occupancy and the current inventory for auditors and admins. Users lets admins create accounts, change managed roles, reset passwords, and remove access.

## Local Playwright evaluation

Use a dedicated SQLite database. Follow the API README to install Python dependencies, apply migrations, and run `python manage.py seed_demo` with the six `EVAL_*` variables set. Export those same local values in the terminal that runs Playwright. Tests create temporary accounts and deactivate them during cleanup. Stock test movements remain in history.

Start the API and UI in separate terminals. Set `CORS_ALLOWED_ORIGINS` on the API to the UI origin and `VITE_API_BASE_URL` on the UI to the API origin, especially when using custom ports. In the UI repository, run:

```sh
npx playwright install chromium
env API_BASE_URL=http://127.0.0.1:8000 UI_BASE_URL=http://127.0.0.1:5173 npm test
```

`BASE_URL` is an alternative to `UI_BASE_URL`. The suite runs in Chromium with one worker. The full JSON report defaults to `test-results/results.json`. Set `PLAYWRIGHT_JSON_OUTPUT_FILE` to choose another path.

### Recorded results

On 1 December 2026, `npm test` ran twice with `API_BASE_URL=http://127.0.0.1:48163` and `UI_BASE_URL=http://127.0.0.1:45163`. Both runs passed all five tests with zero failures, skips, or retries (17.1 seconds and 17.2 seconds). The first used a freshly migrated and seeded SQLite database, and the second reused it. Both ran from clean source copies with Python 3.13.18, Node.js 26.12.1, npm 12.2.1, and Playwright Chromium 159.0.8154.6. Both JSON reports were checked for full results and absence of the local demo passwords.

An initial run failed to launch Chromium while its installer was still running. A subsequent run passed three tests and hit a Vite-served JavaScript syntax error in two. The two passing runs followed an explicit dependency prebundling change in `vite.config.ts`.

The suite covers sign-in and session revocation, technician stock operations, auditor synchronization and write restrictions, admin account lifecycle, and mobile shuttle and dashboard reads. Hosted deployment and simultaneous write contention are outside this suite.
