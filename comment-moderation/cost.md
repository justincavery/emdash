# Running cost

The site operator pays for their existing database and application hosting. This prototype adds a partial database index and admin reads. It creates no database, scheduled job, paid moderation provider or background polling. No deployment or billable load test was performed.

## Local measurements

The [replay](./measure.mjs) runs the [prototype](https://github.com/justincavery/emdash/commit/615b7a57e7376e7553a6ea7a5647d096d8f35af0) handlers with EmDash's D1 dialect and an isolated Miniflare database. It records `meta.rows_read`, `rows_written` and `size_after` with synthetic 26-character comment IDs. The baseline uses the existing status query with its 51-row limit, including the lookahead row. The tables have the relevant comment and entry indexes, six collections and five sample fields per collection. Measurements exclude log-in, the unchanged badge counts and framework initialization.

| Inbox request                               | Previous rows read | Prototype rows read | Additional rows | Prototype SQL statements |
| ------------------------------------------- | -----------------: | ------------------: | --------------: | -----------------------: |
| Empty                                       |                  1 |                   1 |               0 |                        1 |
| One comment                                 |                  2 |                  10 |               8 |                        3 |
| Latest 50 of 2,000 comments on one post     |                103 |                 111 |               8 |                        3 |
| Latest 50 across 50 posts in one collection |                103 |                 210 |             107 |                        3 |
| Latest 50 across six collections            |                103 |                 250 |             147 |                        4 |
| Latest 50 of 2,000 replies to one parent    |                103 |                 162 |              59 |                        3 |

Opening a parent fetches one page of ten direct reply previews. The first page in a 2,000-reply thread read 4,001 rows before adding the index and 12 after. The next page read 3,991 and 13 respectively. The query plan changed from sorting the matching replies to reading them in order using `idx_comments_replies`. A separate workerd test checked a deep page with identical timestamps, with and without `ANALYZE`. The current query reads fewer than 25 rows in both cases.

Creating the index on 2,000 existing replies and one root read 4,084 rows, wrote 2,001 and increased allocated storage by 180,224 bytes (176 KiB). At paid overage rates the one-time database work is about $0.002. Creating a reply added one index write. Creating a root or changing a status added none in the replay. Allocation depends on the database and row size. The migration scans the comments table, including roots. Measure it on a representative backup before a large upgrade.

## Illustrative Cloudflare forecasts

Prices checked on 13 December 2026 in [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/). The figures below are USD at marginal Workers Standard and D1 paid rates if all shared allowances have already been used. They exclude the existing account minimum. Incremental billing is $0 if all added usage fits within the remaining allowances. Actual site traffic, regional CPU time, billing rounding, plan and available headroom are unknown.

| Scenario                     | Inbox loads, reply pages and new replies per day | Extra D1 reads and writes in the period |                      Estimated extra cost |
| ---------------------------- | ------------------------------------------------ | --------------------------------------- | ----------------------------------------: |
| Idle, 2,000 existing replies | 0, 0, 0                                          | 0, 0                                    | $0.00014 per 30 days for retained storage |
| Expected example             | 20, 5, 10                                        | 66,150 reads, 300 writes                |                      $0.00066 per 30 days |
| One busy day                 | 1,000, 500, 1,000                                | 154,000 reads, 1,000 writes             |                          $0.0016 that day |
| Sustained peak example       | 1,000, 500, 1,000                                | 4,620,000 reads, 30,000 writes          |                        $0.048 per 30 days |

- Each inbox load includes refetches after moderation or a filter change. The expected example adds 107 rows per load. The busy example adds 147. Each reply page adds one Worker request and 12 or 13 database reads plus one assumed session lookup. Each new reply adds one write even if the inbox is closed.
- The model starts with 2,000 stored replies and retains new replies throughout the period. Estimated average storage is 90.112 bytes per reply times the starting count plus half the period's new replies. The model uses 1 billion bytes per GB. It assumes five extra CPU milliseconds per inbox load, reply page or reply creation. This is a sensitivity assumption. Miniflare cannot measure billed Workers CPU.
- Multiply additional database reads by $0.001 per million, writes by $1 per million and storage by $0.75 per GB-month. Multiply additional requests by $0.30 per million and CPU by $0.02 per million milliseconds. For the expected month, those components are $0.000066, $0.000300, $0.000145, $0.000045 and $0.000105.
- Workers Paid includes 10 million requests and 30 million CPU milliseconds per month. D1 Paid includes 25 billion reads and 50 million writes per month and 5 GB storage. Free has daily limits of 100,000 Worker requests, 5 million D1 reads and 100,000 D1 writes, plus a 10 ms Worker CPU limit per invocation and 5 GB across the account. Free limits can interrupt service. The estimate excludes other traffic on the account.

## Bounds and rollout checks

The admin requests 50 comments at a time. The API caps each page at 100. Entry lookups deduplicate IDs, batch 50 distinct targets and respect D1's five-term compound query limit. Only a selected parent loads replies. Each additional page needs a click. A failed page has a manual retry. Repeated page loads and incoming reply volume remain uncapped by this change.

Before rollout, the site operator should confirm headroom and record existing Worker CPU, requests, D1 reads, writes and storage. On staging, exercise 20 inbox loads, five parent opens and ten new replies. Compare the first complete telemetry interval and the first full day with the measured workload. Pause rollout if a comparable page reads more than twice the replay estimate, a reply page scans the full thread, or the projected usage exceeds the operator's remaining budget. Revert the admin and server build to stop the new reads. The index continues to use storage and receive writes until a separate reviewed migration removes it. No worker job or retry queue needs draining.

## Repeat the measurement

The run used Node 26.13.1, pnpm 11.9.0, Miniflare 4.20260507.1 and the repository lockfile. Use a clean checkout of the prototype. Save the script from this evidence branch outside the checkout. The command reads the source handlers directly and uses the built workspace dependencies.

```sh
git fetch origin evidence/comment-moderation-context feat/comment-moderation-context
git switch feat/comment-moderation-context
pnpm install --frozen-lockfile
pnpm build
replay_dir="$(mktemp -d)"
git show origin/evidence/comment-moderation-context:comment-moderation/measure.mjs > "$replay_dir/measure.mjs"
node --import ./node_modules/.pnpm/node_modules/tsx/dist/loader.mjs "$replay_dir/measure.mjs"
pnpm --dir packages/core exec vitest run --config vitest.workerd.config.ts tests/workerd/comment-replies-d1.test.ts
```
