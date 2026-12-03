SavoryOps Owner Web
===================

Restaurant owner-facing admin panel built with React and Vite. The application lives in the SavoryOpsOwner folder alongside this readme.

Repository layout
-----------------

  SavoryOpsOwner/    React app (npm package, source, Vite config)
  README.txt        This file

Prerequisites
-------------

  Node.js 18+ recommended
  npm (comes with Node)

Environment variables
---------------------

  1. Open the SavoryOpsOwner directory.
  2. Copy SavoryOpsOwner/.env.example to SavoryOpsOwner/.env (or .env.development).
  3. Edit the file and set URLs and key names so they match your backend and OAuth/login setup.

Secrets and any variable whose name begins with VITE_ are inlined into the browser bundle when you build. Do not put server-only secrets in VITE_ variables unless you accept that they are public to clients.

Development
-----------

  cd SavoryOpsOwner
  npm install
  npm run dev

The dev server uses VITE_HOST and VITE_PORT from your env file when set (defaults: localhost and 5173).

Production build
----------------

  cd SavoryOpsOwner
  npm install
  npm run build

Output is written to SavoryOpsOwner/dist. Serve that folder as static files behind HTTPS in production.

Preview production build locally
--------------------------------

  cd SavoryOpsOwner
  npm run preview

Lint
----

  cd SavoryOpsOwner
  npm run lint

Support
-------

Point VITE_BACKEND_URL at a running SavoryOps compatible API and ensure cookie/localStorage token key names agree with how your auth service stores the session after login.
