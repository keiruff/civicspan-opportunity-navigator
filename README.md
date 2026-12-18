# CivicSpan Opportunity Navigator

A public, browser-based procurement readiness workspace for small businesses, built by Keisha Ruffner / CivicSpan IT Group for the Open Agentic Web Challenge.

**Prototype, not a procurement portal.** Included listings are explicitly fictional; users may import public notice text and its official URL. Capability overlap is a heuristic, not a decision on eligibility. No real bids are submitted and the app does not retrieve live notices. Imported records and checklist state stay in the running tab. Site actions are read-only.

## Run locally
Node 22+; no npm dependencies.
```
npm test
npm start
```
Open http://127.0.0.1:8080. Try selecting a listing, editing profile capabilities, evaluating readiness, reviewing flags, importing a public notice, and exporting a brief.

## Live agent mode
Expand AI model settings, select a browser-compatible provider and connect your own key. The model provider receives chat and any data requested by the agents. Use a restricted key and review the reference runtime's saving behavior; never paste confidential material. No bundled key. The deterministic readiness workspace needs no key.

## Open Agentic Web
Public discovery: `agent-manifest.json`, `civicspan_navigator.network.json`, `links.json`. Four LLM agents communicate through typed requests in a Neuro SAN data-only graph. The top navigator can read site actions and delegate to specialist agents; all private-context allow rules are empty. Reference runtime from Cognizant AI Labs [agentic-web](https://github.com/cognizant-ai-labs/agentic-web/tree/0cd82ff6903be79df42efb6abe1b42741f71594b/skills/agentify-website/runtime) commit 0cd82ff6903be79df42efb6abe1b42741f71594b, Apache-2.0; runtime license included in UPSTREAM-LICENSE.txt. GitHub Pages distribution flattens module paths with an aw- prefix; runtime logic is unchanged. Optional hosted LangChain runner bundle omitted because the static reference entrypoint uses the native runner. Static site actions are local; remote action bridge not implemented. Compatible peer runtimes can discover and load the portable network; without local actions it uses explicitly supplied public notice facts only. No external peer configured in this release. Public artifacts are configured for CORS on Vercel and the local server; GitHub Pages deployment needs independent CORS verification. Full independent interoperability and live provider testing are outstanding.

## Testing and judging
- Nine automated checks: five unit/schema checks, plus four real reference-runtime integration checks using a scripted model (no provider credentials or fees).
- `agent-integration.test.mjs` exercises all four agents, validates actual site action receipts, proves a declined peer never gets contacted, and tests private-context filtering on a stubbed peer. This is not a live provider or independent hosted peer test.
- Live Otari verification: connect an account in AI model settings, select a tool-capable model, and ask the navigator to evaluate fictional DEMO-002 with all three specialists, citing source facts and identifying unknowns. Check the Developer execution trace and confirm the agents/actions actually ran. Use a limited key; never commit or share it.
- Real AI execution requires the visitor's compatible API key. No AI key is needed for the manual readiness workspace.
- Future work: opt-in live public notice feeds, interoperable peer demonstration, accessibility testing, and an independently verified live-provider run.

Original project-specific code: MIT; upstream reference runtime: Apache-2.0.
