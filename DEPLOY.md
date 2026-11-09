# Online demo on Google Cloud

Runs in Aziz's **personal** Google Cloud project `fadenwerk-demo-110967` (account chihaouiaziz10@gmail.com,
paid from the credit), region Frankfurt (`europe-west3`). Never the ISTARI work account: every command below
uses the separate gcloud configuration `personal`. Planned for two weeks; it shuts itself down on **23 Nov 2026, 09:00**.

| | URL |
| --- | --- |
| Short links | https://fadenwerk-aziz.web.app (shop) · https://fadenwerk-office.web.app (back office) |
| Shop | https://fadenwerk-shop-203535898241.europe-west3.run.app |
| Back office | https://fadenwerk-office-203535898241.europe-west3.run.app |
| API | https://fadenwerk-api-203535898241.europe-west3.run.app (used by the two above) |

```
Browser ──> fadenwerk-shop (Next.js)  ──/api proxy──┐
        └─> fadenwerk-office (nginx)  ──/api proxy──┤
        └─> chat WebSocket (one-time ticket) ───────┴──> fadenwerk-api (Fastify, max 1 instance)
                                                              │ Cloud SQL connector (IAM)
                                                              v
                                                   Cloud SQL Postgres 17 (db-f1-micro)
```

## Setup

| Part | Setup |
| --- | --- |
| `fadenwerk-api` | Cloud Run, 0–1 instance (live chat state is in memory), 1 h request timeout for WebSockets, service account `fadenwerk-api` (Cloud SQL client + read access to the Fadenwerk secrets only) |
| `fadenwerk-shop`, `fadenwerk-office` | Cloud Run, 0–2 instances, service account `fadenwerk-web` **with no roles** (not the default account, which is project editor) |
| Database | Cloud SQL `fadenwerk-db`, no authorized networks (only reachable through the IAM-protected connector), TLS only |
| Secrets | Secret Manager: `fadenwerk-database-url`, `fadenwerk-db-password`, and the login passwords `fadenwerk-owner-password` (aziz@), `fadenwerk-reviewer-password` (reviewer@), `fadenwerk-customer-password` (demo@), `fadenwerk-staff-password` (demo team). Nothing in git or in an image |
| Images | Artifact Registry `europe-west3-docker.pkg.dev/fadenwerk-demo-110967/fadenwerk/{api,storefront,admin}`, built by Cloud Build with `deploy/cloudbuild.yaml` |
| Data | Cloud Run job `fadenwerk-seed` (API image, `npm run seed`), passwords from the secrets |
| Costs | Budget alert at 20 € (50/90/100 %). Mostly the database (~10 €/month); the services scale to zero |

## Short links (Firebase Hosting)

Firebase Hosting sites `fadenwerk-aziz` and `fadenwerk-office` answer with a **302 redirect** to the Cloud Run address,
keeping the path. Not a proxy like DocFlow: Firebase forwards only a cookie named `__session` to Cloud Run, and
Fadenwerk uses several cookies (sign-in, bag, chat, department, staff), so proxying would break sign-in and the bag.
The address bar shows the run.app address after the redirect. A config release is one `POST …/versions`
(`{"redirects":[{"regex":"^/(.*)$","location":"https://<service>/:1","statusCode":302}]}`), finalize, release.
The day-14 shutdown leaves these sites in place; they then point at deleted services.

## Security

- **Own passwords:** the public demo passwords from the README don't work online; the sign-in pages don't show them
  (`NEXT_PUBLIC_DEMO_LOGINS=false`, `VITE_DEMO_LOGINS=false`).
- **Read-only reviewer:** `reviewer@fadenwerk.example` sees every back-office page; every change is refused by the API (403).
  Sign-in activity on the Team page is admin-only and not even sent to other roles.
- Login rate limit per visitor (`TRUST_PROXY=true` so the limit counts real client IPs, not Google's front end),
  argon2id passwords, session cookies `Secure` + `HttpOnly`, writes from foreign origins refused (CSRF), no sign-up for staff.
- Headers: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, HSTS, `nosniff`; the back office is `noindex`.
- The API is public because browsers open the chat WebSocket to it directly; everything it serves is also reachable
  through the shop and back-office proxies, so a private API would add no protection here. Protection is in the API itself.
- Checked live: old demo passwords → 401, foreign origin → 403, the 10th bad login in a minute → 429,
  back-office data without a session → 401, reviewer writes → 403.

## Logins

A local copy lives in `secrets/demo-logins.txt` (git-ignored). From Secret Manager:

```bash
export CLOUDSDK_ACTIVE_CONFIG_NAME=personal
gcloud secrets versions access latest --secret=fadenwerk-owner-password      # aziz@fadenwerk.example (admin)
gcloud secrets versions access latest --secret=fadenwerk-reviewer-password   # reviewer@fadenwerk.example (back office, read only)
gcloud secrets versions access latest --secret=fadenwerk-customer-password   # demo@fadenwerk.example (shop)
```

## Deploying an update

```bash
export CLOUDSDK_ACTIVE_CONFIG_NAME=personal   # check: gcloud config get account → chihaouiaziz10@gmail.com
P=fadenwerk-demo-110967; N=203535898241; R=europe-west3
API=https://fadenwerk-api-$N.$R.run.app; SHOP=https://fadenwerk-shop-$N.$R.run.app
gcloud builds submit --config deploy/cloudbuild.yaml --region=$R --substitutions=_APP=api .
gcloud builds submit --config deploy/cloudbuild.yaml --region=$R \
  --substitutions="_APP=storefront,_API_URL=$API,_SITE_URL=$SHOP,_CHAT_WS_URL=wss://fadenwerk-api-$N.$R.run.app/api/v1/chat/ws,_DEMO_LOGINS=false" .
gcloud builds submit --config deploy/cloudbuild.yaml --region=$R --substitutions="_APP=admin,_DEMO_LOGINS=false" .
for s in api:api shop:storefront office:admin; do
  gcloud run deploy fadenwerk-${s%%:*} --image=$R-docker.pkg.dev/$P/fadenwerk/${s##*:}:latest --region=$R
done
gcloud run jobs execute fadenwerk-seed --region=$R --wait   # only to reset the demo data
```

The API applies database migrations when it starts.

## Shutdown (day 14) and teardown

Cloud Scheduler jobs on 23 Nov 2026 (Europe/Berlin): `fadenwerk-stop-db` (09:00, stops the database, data kept)
and `fadenwerk-delete-{api,shop,office}` (09:05, delete the services; images stay). After that the project costs
almost nothing.

- **Extend:** `gcloud scheduler jobs pause fadenwerk-stop-db fadenwerk-delete-api fadenwerk-delete-shop fadenwerk-delete-office --location=europe-west3`
- **Bring back after the shutdown:** `gcloud sql instances patch fadenwerk-db --activation-policy=ALWAYS`, then the three `gcloud run deploy` lines
  above with the full flags from the first deployment (service account, ports, env vars; see git history of this file).
- **Delete everything for good:** `gcloud projects delete fadenwerk-demo-110967`
