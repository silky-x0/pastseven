# Static files, no backend

The first version of Past Seven has no server and no database: each scheduled Run publishes the Feed data as static files on a CDN, and the installable web app reads them directly. There are no accounts, every Reader sees the same shared Topics and the data changes only a few times a day, so a server would add cost and upkeep without adding anything, while static hosting costs nothing. The published file layout is the API contract, so a real API (planned later, likely TypeScript) can sit behind the same layout without breaking the app.

## Considered Options

- Python API with SQLite on one small server: rejected, it pays for and maintains what static files already do.
- TypeScript API with Postgres: rejected for now, it means two runtimes and more upkeep, with no need for multiple writers yet.
