# CycleGo Frontend

## Local setup

Use Node.js 24 with npm. From `fe/`, install from the checked-in lockfile and start Next.js.

```sh
npm ci
npm run dev
```

Open `http://localhost:3333` for the storefront or `http://localhost:3333/admin` for the admin demo. The shopping flow, demo orders, and admin edits use this browser's local storage. Use demo information in the forms. In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The storefront routes are under `app/(storefront)/`. Their page sections live in `components/section/user/`; admin page sections live in `components/section/admin/`.

Open `http://localhost:3333/RAG` to ingest text or JSON and ask questions. That route uses FastAPI at `http://127.0.0.1:8888` by default. Set `NEXT_PUBLIC_API_URL` to override it. See the [backend setup and seed instructions](../be/README.md).

## Checks

Run from `fe/`.

```sh
npm run lint
npm run build
```

For UI changes, also open the affected route and check the workflow described in the request. For API integration changes, exercise the relevant loading, success, empty, and error states. See [frontend agent instructions](AGENTS.md) for coding conventions.
