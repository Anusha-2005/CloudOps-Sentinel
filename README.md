# CloudOps Sentinel

CloudOps Sentinel is a full-stack monitoring application for a registry of servers. Its collector generates **simulated telemetry**, evaluates each server’s thresholds, and opens an incident for each critical resource. The React dashboard reads those records through an Express API backed by MongoDB.

## Features

- **Overview** shows inventory health counts, resource charts for a selected server, and the five most recent incidents. Counts use the stored server status. A server with no status contributes only to the total.
- **Servers** displays registered hosts, activity, health, and the latest CPU, memory, and disk readings. The API supports creating, editing, and deleting servers.
- **Monitoring** plots up to 50 recent samples in chronological order. The dashboard shows observation times and labels samples older than two minutes as historical when fetched.
- **Incidents** displays captured evidence and lifecycle status with cursor pagination. Operators can acknowledge or resolve incidents through the API.

## Application Screenshots

CloudOps Sentinel provides a dashboard for monitoring server health, tracking resource utilization, and managing infrastructure incidents.

### 1. Infrastructure Overview
![CloudOps Sentinel Overview](docs/screenshots/overview.png)

### 2. Recent Incidents
![Recent Incidents Dashboard](docs/screenshots/overview-incidents.png)

### 3. Server Inventory
![Server Inventory](docs/screenshots/servers.png)

### 4. Resource Monitoring
![Resource Monitoring](docs/screenshots/monitoring.png)

## Technology stack

| Layer | Implementation |
|---|---|
| Frontend | React 19, React Router 7, Vite 8, Axios, Recharts, Lucide React |
| Backend | Node.js with ES modules, Express 5, Mongoose 9, MongoDB |
| Development and testing | npm lockfiles, Nodemon, ESLint, Node’s built-in test runner |

## Architecture

The frontend shares requests by resource and server ID, caches successful reads for 60 seconds, and limits concurrent latest-reading requests to four. On the backend, simulation generates readings, monitoring evaluates thresholds, and the incident service persists actionable events.

```text
client/
  src/api/          Axios client and shared request store
  src/hooks/        React subscriptions to API data
  src/pages/        Overview, Servers, Monitoring, Incidents
  src/components/   Navigation, inventory, charts, incident table
  test/             HTTP client and request lifecycle tests
server/
  src/app.js        Express middleware and route registration
  src/server.js     Database connection, HTTP listener, collector startup
  src/config/       MongoDB connection
  src/routes/       Server, metrics, and incident endpoints
  src/controllers/  Request validation, queries, and responses
  src/models/       Server, Metrics, Incident
  src/services/     Simulation, threshold evaluation, collection, incident creation
  test/             API, model, and service tests
```

## Installation and configuration

Use Node.js 24 with npm and a running MongoDB instance. From the repository root, install the locked dependencies for both applications:

```sh
npm ci --prefix server
npm ci --prefix client
```

Create a local `server/.env` with development values appropriate to your machine. The example uses a local MongoDB instance and enables the simulator for a demonstration.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017/cloudops_sentinel
PORT=5000
CLIENT_URL=http://localhost:5173
METRICS_SIMULATION_ENABLED=true
```

`MONGODB_URI` is required. The API defaults to port 5000. Set `CLIENT_URL` to the browser’s exact frontend origin. Collection starts only when `METRICS_SIMULATION_ENABLED` equals `true`; enable one collector process per database.

The client defaults to `http://localhost:5000/api` in development and same-origin `/api` in production. To override it, set `VITE_API_BASE_URL` in `client/.env.local`, including the `/api` suffix. Restart Vite or rebuild after changing it.

Start the applications in separate terminals from the repository root:

```sh
npm --prefix server run dev
```

```sh
npm --prefix client run dev
```

Open the URL printed by Vite. Visit `http://localhost:5000/api/health` to check the API. For a first reading, register an active server using the example below and allow a collection pass to finish.

## API reference

All paths are relative to `http://localhost:5000/api`. Resource responses include `success`, `message`, and `data`. IDs are 24-character hexadecimal MongoDB ObjectIds.

| Method | Path | Behavior |
|---|---|---|
| GET | `/health` | API availability message |
| POST | `/servers` | Create a server and return it with HTTP 201 |
| GET | `/servers` | List registered servers |
| GET | `/servers/:id` | Retrieve one server |
| PATCH | `/servers/:id` | Validate and update supplied editable fields |
| DELETE | `/servers/:id` | Delete and return the server |
| GET | `/servers/:id/metrics/latest` | Latest sample, or `data: null` before collection |
| GET | `/servers/:id/metrics/history` | Newest-first samples for one server |
| GET | `/incidents` | List incidents; optional `severity` and `status` filters |
| GET | `/incidents/:id` | Retrieve evidence, references, and lifecycle timestamps |
| PATCH | `/incidents/:id/acknowledge` | Acknowledge an open incident; send no fields |
| PATCH | `/incidents/:id/resolve` | Resolve an open or acknowledged incident; send no fields |

Example JSON body for `POST /servers`:

```json
{
  "serverName": "Development web server",
  "hostname": "web-01.example.test",
  "ipAddress": "192.0.2.10",
  "environment": "Development",
  "status": "Healthy"
}
```

`serverName`, `hostname`, and `ipAddress` are required. Hostnames are lowercased, validated, and indexed as unique. Addresses accept IPv4 or IPv6. Optional fields include `operatingSystem`, `environment` (Development, Staging, Production), and `status` (Healthy, Warning, Critical). CPU, memory, and disk thresholds accept percentages from 0 to 100 and default to 80, 85, and 90 respectively. `isActive` defaults to true.

Metrics history and incident lists accept `limit` (1–200, default 50) and `cursor`. Pass the returned `nextCursor` as the next request’s cursor, URL-encoded and with the same filters. A null cursor marks the last page. Invalid inputs return 400, missing resources return 404, and duplicate hostnames or invalid incident transitions return 409.

## Monitoring and incident lifecycle

1. On startup, the enabled collector samples active servers. Each subsequent pass starts 60 seconds after the previous pass finishes. A sample stores CPU, memory, and disk percentages, inbound and outbound bytes per second, and `recordedAt`.
2. Each resource is evaluated independently. A reading equal to its threshold creates no anomaly. An exceedance is **Warning** until it reaches **Critical** at `min(100, threshold + 10)`. For an 80% CPU threshold, 80% produces no event, 85% produces Warning, and 90% produces Critical.
3. A critical sample is saved with a pending marker. The incident service captures the resource, measured value, threshold, severity, and references to the server and sample. A unique index on **(sample, resource)** makes replay safe. Later passes retry up to 50 pending samples. Separate critical samples can open separate incidents for the same server.
4. Incidents start **Open**. Acknowledgement sets `acknowledgedAt`; resolution sets `resolvedAt`. Direct resolution from Open leaves `acknowledgedAt` null. Resolved is terminal. Conditional database updates protect these transitions from concurrent requests.

## Performance optimization

| Production artifact | Before | After |
|---|---:|---:|
| Main JavaScript entry, uncompressed | 751.21 KB | 270.64 KB |
| CSS | 7.50 KB | 7.50 KB |

The main entry shrank by **480.57 KB (64.0%)**. React loads each page on navigation through `lazy()` and `Suspense`, while the header and sidebar stay mounted. The chart renderer is a separate **411.70 KB** chunk requested when readings are available to plot. The reduction measures the entry file; users who visit chart views download additional JavaScript.

## AI Development Experience – Code0

Code0 was used during backend API development, metrics collection, incident management, frontend integration, and performance optimization.

Five development activities, including Code0 assistance, independent verification, and outcomes, are documented in the [Code0 Development Report](CODE0_DEVELOPMENT_REPORT.md).

## Testing and verification

From the repository root:

```sh
node --test client/test/dashboardApi.test.js client/test/resourceStore.test.js
node --test server/test/serverRoutes.test.js server/test/metricsRoutes.test.js server/test/metricsMonitoring.test.js server/test/incidentService.test.js server/test/incidentRoutes.test.js
npm --prefix client run lint
npm --prefix client run build
```

On Windows PowerShell, use `npm.cmd` if script policy blocks `npm.ps1`. The production build writes to `client/dist/`.

**Verified results:** 5 frontend tests and 22 backend tests passed, with zero failures or skips. Client ESLint also passed in the verified optimization run.

| Passing frontend test | What it verifies |
|---|---|
| Configuration and health counts | Base URL selection, unspecified server status, and genuine zero counts |
| Axios API contracts | Express response envelopes, chronological samples, and opaque incident cursors |
| Shared request lifecycle | Remount reuse, expiry on resume, and isolated retry |
| Unmount and late responses | Cancellation and protection against a superseded response overwriting current data |
| Latest-reading concurrency | Four active request slots and cancellation of queued reads |

Backend tests cover server CRUD, metric validation and scheduling, history pagination, incident deduplication and recovery, lifecycle transitions, and safe error responses. HTTP tests exercise the routes over loopback; persistence tests use simulated MongoDB collection operations. Live database index enforcement is a separate deployment check.

## Security considerations

The API currently exposes unauthenticated read and write endpoints. Keep a demonstration instance on a trusted network. CORS configures browser access and does not authenticate callers. Keep database credentials in the server environment; Vite exposes `VITE_*` values to the browser. Server writes allowlist editable fields, validate IDs and values, and return sanitized errors for unexpected storage failures.

## Future improvements

- Add authentication, role-based authorization, and an audit trail for incident actions.
- Add a real telemetry ingestion adapter alongside the simulator.
- Define retention and archival policies for samples and incidents.
- Add integration tests against a disposable MongoDB instance and browser tests for the dashboard workflow.
