# EvidenceBridge
Compare evidence, not just numbers. A read-only Open Agentic Web MVP 0.3 prototype.

Public demos:
- https://evidencebridge-climate-a.pages.dev/
- https://evidencebridge-climate-b.pages.dev/

Two prototype publishers expose manually transcribed 2024 report snapshots attributed to NASA GISTEMP and NOAA NCEI. Neither agency operates or endorses these sites. Data is not a live feed. The comparison checks declared metadata; different methods or baselines block subtraction. Separately published common-reference estimates are displayed, not converted. A replay verifies consistency, not source authenticity, freshness or independent evidence.

## Run checks
Requires Node.js 24 (tested with 24.20.0) and npm. No npm dependencies or API keys required for unit tests.
```sh
npm test
node replay-receipt.mjs P8_SAMPLE_RECEIPT.json
```
The test suite includes the older ungated gateway's parser/validation regression, plus the current P28 admission gateway's tests; P21 gateway is historical test material only, not a deployment target. The production gateway uses p28-gateway.mjs. Never deploy the historical ungated gateway.

## Layout
- sites/a and sites/b: exact deployed public static trees, including HOCON source, generated manifests, read-only action bridge and pinned browser runtime.
- p28-gateway.mjs: restricted model gateway with P27 admission and P28 verification frame.
- p28-wrangler.json: configuration example with placeholder public sitekey. It targets the existing EvidenceBridge worker; **do not deploy it as-is** to another account.
- Root comparison modules and tests: deterministic metadata checking, receipt replay and projection.

## Reproduce the published network files
The official upstream checkout is https://github.com/cognizant-ai-labs/agentic-web at c664b0f2a7b8bb9a7d2a82468dfe474c4725001a. Clone it separately and checkout this exact commit. From each site directory, run Node on the upstream skill's scripts/build_network.mjs with the site's publisher_a.hocon or publisher_b.hocon, --manifest agent-manifest.json and --check. The checked-in files are already generated. For a live check, run upstream check_partner.mjs with the exact peer network URL and --origin of the caller. The Pages canonical bridge redirect yields a nonfatal warning. This is not official Stage One certification.

## Deployment boundaries
The static trees are pinned to the two canonical public origins. They are not a generic one-command deployment for arbitrary hosts. A fork must adapt both origins, manifest links, bridge callerOrigins, CSP, evidence origin allowlists, gateway URL and Turnstile hostname. Preserve the no-provider comparison and consent boundary. To configure the optional chat gateway, create a new Free Worker and SQLite Durable Object, set the matching public Turnstile sitekey, and install TURNSTILE_SECRET using the host's secret manager. Never include a secret in Git or browser code. The current model and quota are Cloudflare-specific. Free inference is limited to 30 calls/day project-wide, 16/IP/day and 8 per short verified session; not guaranteed available. BYOK settings are optional. The no-model comparison remains available without verification.

## Provenance and review status
Upstream templates/runtime retain Apache-2.0 notices; see UPSTREAM-LICENSE.txt, UPSTREAM-NOTICE.txt and site runtime licenses. The release retains exact upstream runtime files. Original EvidenceBridge project code is licensed under Apache-2.0 (see LICENSE). Upstream notices and licenses remain intact. Third-party report data is attributed to its publishers; the code license does not grant rights to third-party marks or materials. Actual production read/replay and genuine Turnstile session mint passed on both sites. Real GLM function calling passed in earlier candidate tests before admission gate; final gated production inference is still pending. No claim of official conformance certification.

## Portable policy audit
Run `node p32-policy-audit.mjs policy-results.json` (new output path required). The script checks 3 curated historical source cases and 165 synthetic metadata variants in both directions, including deterministic replay. These are policy fixtures, not an independent accuracy benchmark. No network or model is used.
