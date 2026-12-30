# Test results — 30 December 2026

Test environment: Linux, Node.js 24.24.0, SQLite built into Node.js.

| Check | Result |
|---|---|
| TypeScript compilation and Vite production build | Passed |
| Node unit tests | 8 passed, 0 failed |
| API smoke: login, role restrictions, duplicate SKU, receipts/issues, negative-stock prevention, count adjustments, archive, audit, reports, logout | Passed |
| Read-only mode: anonymous snapshot and blocked write/login | Passed |
| Prebuilt frontend HTML and both bundles served via HTTP | Passed |
| Playwright UI integration | Not executed: Chromium binary was unavailable in this environment |
| Windows startup scripts / Docker build / GitHub-hosted CI | Not executed |

Browser integration test code is included in client/ui-smoke.mjs. The React source compiled successfully, but interactive and visual browser checks could not be completed here. Run the included Playwright test in an environment with Chromium installed. This is a portfolio demonstration, not a production quality or security certification.
