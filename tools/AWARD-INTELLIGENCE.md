# Federal award intelligence (development tool)

This optional, dependency-free Node.js 22+ companion makes the Opportunity Navigator more useful for **market research**. It does not change the existing public readiness workspace, agent graph, competition submission, or browser data. This is not a SAM.gov bid feed.

The tool uses the public USAspending prime-contract award search API, not a paid service. No API credential, cloud subscription, AI provider, signup, private profile data or account is needed. Network access occurs only on an explicit `--live` command. There are no automatic calls, no retries, no bidding, no contacts and no background job.

## Run

From the repository root:

```sh
node --test tools/award-intelligence.test.mjs
node tools/award-intelligence.mjs --states VA,MD,DC,PA --start 2026-01-01 --end 2026-12-29
node tools/award-intelligence.mjs --live --states VA,MD,DC,PA --start 2026-01-01 --end 2026-12-29 --out award-research.json
```

The second command shows the request without contacting the network. The third retrieves records and writes a JSON report locally; an existing output file is never overwritten. Use a new filename on each run and do not commit your generated report by accident.

Defaults: last 12 months; VA, MD, DC and PA **place of performance** (not contractor headquarters); software, systems, facilities management and other computer-related services plus computer wholesale NAICS 541511, 541512, 541513, 541519 and 423430 (research filters, not claims about registration or scope). Default 2 pages of 50 records, maximum 5 pages of 50. Customize dates, NAICS and geography using `--help`. Records are sorted on reported award amount; the results are a bounded sample, not a complete census.

The data are contract award records, not active solicitations. The source links open the official award pages. Reported amounts are not vendor revenue, contract ceiling or a guarantee of future purchases. Dates may be modified. A recipient research list groups by UEI where provided, otherwise by normalized name; name-only grouping needs human identity verification. A lead is not a proven need, contact permission, opportunity, partner or award to CivicSpan. Verify actual award scope, potential follow-on or subcontract availability, eligibility and contact channels before adding to a sales pipeline.

No synthetic record is mixed into live output. A failing HTTP request or invalid response stops the run without saving a report. A capped result is explicitly marked `hasMoreResults`.

## Sources

- API documentation: https://api.usaspending.gov/docs/endpoints/api/search/spending_by_award/
- Request/response contract: https://github.com/fedspendingtransparency/usaspending-api/blob/master/usaspending_api/api_contracts/contracts/v2/search/spending_by_award.md
- Filters: https://github.com/fedspendingtransparency/usaspending-api/blob/master/usaspending_api/api_contracts/search_filters.md

Local mock-based tests exercise request filters, fail-closed behavior, bounded pagination and evidence grouping. A real external API run remains to be verified from a network with access. Do not interpret a dry run or mock test as retrieved award data.
