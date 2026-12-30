# StockPilot — Inventory Management System

StockPilot is an AI-assisted full-stack portfolio project that demonstrates inventory control for a fictional Oslo warehouse.

## Start on Windows

1. Extract the **whole** ZIP into a normal folder.
2. Install **Node.js 24 or newer** if needed.
3. Double-click **run-windows.cmd** inside the StockPilot folder.
4. Wait until the command window displays `StockPilot running at http://127.0.0.1:5096`.
5. Open **http://localhost:5096** and keep the command window open.

The download includes the prebuilt React frontend, so the normal startup needs only Node.js and no npm downloads. If you clone the source from GitHub, the script builds the frontend using npm first (internet access is required for npm packages).

| Local demonstration role | Email | Password |
|---|---|---|
| Manager | manager@stockpilot.test | StockDemo123! |
| Warehouse employee | warehouse@stockpilot.test | StockDemo123! |

Use the one-click Manager demo or Warehouse demo buttons. These are fictional demonstration credentials, not production accounts.

## What the application does

- **Overview:** total active SKUs, units on hand, estimated inventory value, low-stock alerts, seven-day movement chart, stock by category and recent transactions.
- **Product catalog:** search/filter by SKU, category, supplier, location or stock status. Managers add/edit product records, set integer reorder levels and unit costs in NOK, and archive zero-stock products.
- **Stock movements:** warehouse staff and managers record receipts and issues; managers alone perform physical stock-count adjustments. Every mutation records date, employee, reference, delta and resulting balance in an audit history.
- **Validation:** unique SKU, non-negative stock, valid quantities and safe integer costs; the balance update and movement record commit together in one SQLite transaction.
- **Suppliers:** grouped stock, units on hand and replenishment needs derived from product records.
- **Reports:** export stock valuation and movement history as CSV; movement report supports date range in UTC. Formula-leading CSV cells are neutralized.
- **Authentication:** local demo uses salted scrypt passwords, random session tokens, expiry, login rate limits and role checks on the API. Local mode is restricted to loopback.
- **Public spectator:** a Docker-hosted read-only demonstration with fictional data and no write access.

## Technology

React 19, TypeScript, Vite, Lucide icons, Node.js 24, JavaScript ES modules, REST API built with Node's HTTP module, SQLite using `node:sqlite`, Node test runner, Playwright, Docker, GitHub Actions.

The backend needs no external runtime packages. React assets ship prebuilt in the ZIP.

```text
Browser React/TypeScript
          |
          | REST + Bearer token
          v
Node HTTP server -> auth / role rules -> SQLite
                              |
                    transactions + audit log
```

Data model: Users, Products, Movements. Each movement references exactly one product; balances are kept in the product row and updated transactionally. Prices are stored as integer øre; the UI formats NOK. Reports are planning/stock summaries, not accounting books.

## Development

```bash
npm start
# Another terminal:
cd client
npm ci
npm run dev
```

Open http://localhost:5178 for the Vite development interface. The proxy sends `/api` to port 5096. For the single-port production frontend locally, run `npm run build` and open http://localhost:5096.

### Tests

```bash
npm test
npm run build
```

Use a fresh test database for integration tests, since they change stock. For example, on Linux:

```bash
STOCKPILOT_DB=/tmp/stockpilot-test.db npm start
# Another terminal:
npm run test:api
cd client
npx playwright install chromium
npm run test:e2e
```

The UI test uses a fresh demo database and records new demo stock. If a browser is not installed, install Playwright Chromium first. See [test results](docs/TEST_RESULTS.md).

## API

| Method | Path | Access |
|---|---|---|
| GET | /api/health | Public |
| POST | /api/auth/login | Local mode |
| POST | /api/auth/logout | Authenticated local session |
| GET | /api/me | Authenticated local session / spectator |
| GET | /api/snapshot | Authenticated local session / spectator |
| POST | /api/products | Manager |
| PUT | /api/products/{id} | Manager |
| DELETE | /api/products/{id} | Manager; archives empty product |
| POST | /api/movements | Manager or Warehouse; stock count needs Manager |
| GET | /api/reports/stock | Authenticated / spectator |
| GET | /api/reports/movements?from=YYYY-MM-DD&to=YYYY-MM-DD | Authenticated / spectator |

The app seeds fictional data in the first run. Local data persists under `data/local.db`, ignored by Git. Backup or stop the server before deleting a demo database if you want to reset it. You can use `STOCKPILOT_DB` to choose a different test/demo DB.

## Safe public demo

```bash
docker compose up --build
```

Open http://localhost:5096. Docker runs **read-only** mode on port 8080, separately seeded with fictional data. Login and mutations are disabled. A Docker-capable host can deploy this image and expose its own HTTPS URL; only share that link after testing the deployment.

Do not point readonly mode at a private or real inventory database. Local demo credentials are intentionally public and must not be used for production. No production deployment, authentication provider, user provisioning, multi-warehouse, purchase orders, vendor contracts, barcode scanners, physical inventory reconciliation workflows or accounting integration are included. Session tokens are in memory and expire after eight hours; a server restart logs users out. The app is meant for a single-process fictional portfolio demonstration.

See [Norwegian quickstart and GitHub guide](docs/START_HER_NO.md).
