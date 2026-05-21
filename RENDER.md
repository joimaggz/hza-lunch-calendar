# Render Deployment

This copy is prepared for Render as a Node web service.

## Files Render Uses

- `server.js` serves the existing static site and API endpoints.
- `package.json` defines `npm start`.
- `render.yaml` defines the Render web service and persistent disk.
- `data/state.json` and `data/weekly-results.json` are used as seed data on first deploy.

## Important

Render filesystems are ephemeral unless data is written to a persistent disk. This project uses `DATA_DIR=/var/data` and a Render disk mounted at `/var/data`, so schedule edits, backups, and statistics survive restarts and deploys.

The original local PowerShell setup is still in `C:\Lunsjkalender`; this folder is the Render migration copy.

## Render Settings

Use these settings if you create the service manually instead of using `render.yaml`:

- Service type: Web Service
- Runtime: Node
- Build command: `npm install`
- Start command: `npm start`
- Environment variable: `DATA_DIR=/var/data`
- Persistent disk mount path: `/var/data`
- Health check path: `/healthz`

The first Render startup copies the included `data/state.json`, `data/weekly-results.json`, and existing `data/backups` files into the persistent disk if the disk is empty.
