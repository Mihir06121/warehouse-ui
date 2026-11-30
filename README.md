# Warehouse UI

React, TypeScript, Vite and Material UI. The initial scaffold was checked with Node.js 26 and npm 12.

```sh
npm install
npm start
npm run build
```

Vite defaults to `http://127.0.0.1:5173`. Set `HOST` and `PORT` to change the bind address. Set `VITE_API_BASE_URL` to the API origin and visit `/login` with an account seeded by the API. Chromium and JSON reporting are configured for Playwright. Workflow tests will be added when the UI and API workflows are available.

After applying API migrations and running `seed_demo`, sign in and open Warehouse to see live API data. Select a cell to see its status and any stored pallet's details. The map fetches on entry. Loading, unloading and cross-session refresh are pending.
