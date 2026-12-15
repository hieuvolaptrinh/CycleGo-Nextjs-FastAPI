# CycleGo Frontend

## Local setup

Use Node.js 24 with npm. From `fe/`, install from the checked-in lockfile and start Next.js.

```sh
npm ci
npm run dev
```

Open `http://localhost:3333/RAG` to ingest text or JSON and ask questions. The default FastAPI origin is `http://127.0.0.1:8888`. Set `NEXT_PUBLIC_API_URL` to override it. In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The entry point for `/` is [app/page.tsx](app/page.tsx). For a change that calls the API, use the [backend setup and seed instructions](../be/README.md) and check the relevant API contract before testing the page.

## Checks

Run from `fe/`.

```sh
npm run lint
npm run build
```

For UI changes, also open the affected route and check the workflow described in the request. For API integration changes, exercise the relevant loading, success, empty, and error states. See [frontend agent instructions](AGENTS.md) for coding conventions.
