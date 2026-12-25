# MarketPilot External Tools & Execution Centre

The External Tools & Execution Centre connects MarketPilot to specialist production services and tracks work from submission through returned deliverables, revision, approval and customer handoff.

## What is included

- Workspace-scoped external tool registry and encrypted API credential vault.
- HTTPS API connectors with configurable authentication header/prefix.
- Capability metadata and automatic capability/name matching when dispatching a task.
- Persistent production queue processed by the MarketPilot background worker.
- Immediate-result and asynchronous provider workflows.
- Signed provider callbacks (HMAC-SHA256) or status-endpoint polling.
- Returned deliverable records with preview/download URLs and metadata.
- Task activity history, failure handling, retry, cancellation and revision requests.
- Explicit approval gate before a task can be marked delivered.
- Workspace membership policies and owner/admin controls for tool setup, approval and delivery.

## Required deployment setup

1. Apply database migrations in order through `011_external_tools_execution_hub.sql` (including migration `010_native_messaging_webhooks.sql`).
2. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `MARKETPILOT_CREDENTIAL_KEY` on both the web service and worker. Generate the encryption key with `openssl rand -base64 32`. Keep the same key across both services and all restarts; losing it makes stored provider credentials unreadable.
3. Set `PUBLIC_API_URL` to the public HTTPS origin of the MarketPilot web service on both services, e.g. `https://your-marketpilot-domain.example`.
4. Deploy the separate `marketpilot-automation-worker` service. The worker claims external tasks, submits them, and polls configured status endpoints.
5. Connect an API-compatible provider from **External tools**. Use the provider's HTTPS task endpoint, API token, and either a status URL template or callback signing secret.

## Provider request contract

MarketPilot sends a JSON POST to the configured submission URL. Authentication is sent using the configured header and prefix. The request body contains:

- `task_id`, `project_name`, `task_type`
- `instructions`, `revision_notes`
- `input_files` (array of `{ name, url }`)
- `payload` (additional JSON object)
- `callback_url` (present only when `PUBLIC_API_URL` and a callback secret are configured)

The provider should return one of:

- **Immediate completion:** `{ "status":"completed", "output_url":"https://...", "file_name":"final.mp4", "mime_type":"video/mp4" }`
- **Multiple outputs:** `{ "status":"completed", "deliverables":[{ "name":"Final video", "file_url":"https://...", "preview_url":"https://...", "mime_type":"video/mp4" }] }`
- **Asynchronous acceptance:** `{ "job_id":"provider-job-123" }`. MarketPilot stores the provider job ID and polls the configured status URL, replacing `{jobId}` with the encoded provider job ID. The status endpoint should later return a completed or failed result in the formats above.

For callback completion, the provider POSTs the completion JSON to `callback_url` and includes `X-MarketPilot-Signature: sha256=<hex>`. The hex value is HMAC-SHA256 of the exact raw JSON request body, using the callback signing secret saved when connecting the tool.

## Operational boundaries

- The generic connector is a transport and job-lifecycle adapter, not a universal integration. A provider with OAuth-only access, a proprietary request format, browser-only operation, binary upload requirements, or special polling semantics needs a dedicated provider adapter or a small integration service that implements this contract.
- The worker sends input file URLs to the provider; it does not upload the files to the provider or copy returned files into MarketPilot object storage. Returned files are linked and tracked in MarketPilot. Use stable, access-controlled HTTPS URLs.
- The provider's usage charges, rate limits, licensing and terms remain separate. Configure spending limits with the provider where available.
- Marking a task delivered records the handoff in MarketPilot. The customer delivery link is shareable and expires after 30 days. Marking delivered records the handoff; it does not automatically send a message. Actual email, WhatsApp or other customer-channel delivery requires a separately connected delivery channel. Cancelling a task stops MarketPilot tracking but cannot guarantee that the external provider cancels work already running.
- Use only APIs and accounts you are authorised to access. Do not provide credentials for accounts you do not control.

After an administrator approves a result and marks it delivered, MarketPilot creates a time-limited customer delivery page (30 days) when `PUBLIC_API_URL` is configured. The page lists the returned file links and can be copied from the task detail view. The link is a bearer link: share it only with the intended customer. The actual file remains hosted by the external provider unless that provider returns a durable download URL.
