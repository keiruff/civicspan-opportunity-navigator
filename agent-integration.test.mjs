// Reproducible integration tests: real reference orchestration and real site
// actions, deterministic scripted model responses. No API key, model call,
// provider fees or network connection. These are NOT a live inference test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "./aw-actions.js";
import { AgentNetwork } from "./aw-kernel.js";
import { TraceBus } from "./aw-trace.js";
import { runAgent, dispatchToolCall, buildToolTable } from "./aw-runner.js";
import { registerActions } from "./site-actions.js";
import { getDetail } from "./app.js";

const base = "https://keiruff.github.io/civicspan-opportunity-navigator";
const networkName = "civicspan_navigator";
const manifest = JSON.parse(await readFile(new URL("./agent-manifest.json", import.meta.url)));
const config = JSON.parse(await readFile(new URL("./civicspan_navigator.network.json", import.meta.url)));
const scope = { base, network: networkName };
const chain = [base + "::" + networkName];
const item = getDetail("DEMO-002");
function makeContext(steps, suppliedConfig = config) {
  const network = new AgentNetwork(suppliedConfig, networkName);
  const actions = new ActionRegistry();
  registerActions({ register: def => actions.register(scope, def) });
  const calls = [];
  const llm = {
    async chat({ messages, tools }) {
      const index = calls.length;
      const result = { messages: structuredClone(messages), tools: structuredClone(tools) };
      calls.push(result);
      assert.ok(index < steps.length, "Unexpected extra model call");
      const step = steps[index];
      step.check?.(result);
      if (!step.tool) return { content: step.text, toolCalls: [] };
      assert.ok(tools.some(t => t.function.name === step.tool), "Tool was not offered: " + step.tool);
      return { content: "", toolCalls: [{ id: "mock-" + index, type: "function", function: {
        name: step.tool, arguments: JSON.stringify(step.args || {})
      }}] };
    }
  };
  return { calls, ctx: { network, manifest, actions, baseOrigin: base, displayOrigin: new URL(base).host,
    trace: new TraceBus(), isTop: true, frontMan: network.findFrontMan(), history: [],
    llm, slyData: { private_test_token: "NEVER_SEND_THIS_TEST_VALUE" }, mock: true } };
}
function receipts(call) {
  return call.messages.filter(m => m.role === "tool").map(m => JSON.parse(m.content));
}
function websiteResult(call, toolName) {
  const msg = call.messages.find(m => m.role === "tool" && m.name === toolName);
  assert.ok(msg, "Missing result for " + toolName);
  const receipt = JSON.parse(msg.content);
  assert.equal(receipt.status, "succeeded");
  return receipt.result;
}

test("Navigator delegates to all three specialists, grounding results in actual read-only page state", async () => {
  const steps = [
    { tool: "website_read_workspace" },
    { tool: "opportunity_analyst", args: { request: "Investigate fictional DEMO-002." }, check(call) {
      const result = websiteResult(call, "website_read_workspace");
      assert.ok(result.opportunities.some(x => x.id === "DEMO-002" && !x.imported));
      assert.match(result.data_notice, /fictional/i);
    }},
    { tool: "website_read_opportunity", args: { id: "DEMO-002" } },
    { text: "DEMO-002 is fictional. The scope is M365 migration and staff enablement.", check(call) {
      const result = websiteResult(call, "website_read_opportunity");
      assert.equal(result.opportunity.id, "DEMO-002");
      assert.equal(result.opportunity.title, item.opportunity.title);
      assert.match(result.opportunity.source, /fictional/i);
    }},
    { tool: "readiness_reviewer", args: { request: "Evaluate DEMO-002's selected capabilities and gaps." } },
    { tool: "website_read_opportunity", args: { id: "DEMO-002" } },
    { text: "Capability overlap is 67%, not eligibility or a win probability. Review cybersecurity and certification.", check(call) {
      const result = websiteResult(call, "website_read_opportunity");
      assert.equal(result.readiness.overlap, 67);
      assert.deepEqual(result.readiness.missing, ["Cybersecurity"]);
      assert.ok(result.readiness.flags.some(flag => flag.includes("SWaM")));
    }},
    { tool: "bid_planner", args: { request: "Build the human review checklist for DEMO-002." } },
    { tool: "website_read_opportunity", args: { id: "DEMO-002" } },
    { text: "Verify the notice, mandatory requirements, staffing, pricing, and submission instructions.", check(call) {
      const result = websiteResult(call, "website_read_opportunity");
      assert.equal(result.readiness.checklist.length, 5);
    }},
    { text: "DEMO-002 is fictional. Overlap: 67%. Cybersecurity is missing. Verify requirements and obtain human bid/no-bid approval.", check(call) {
      const names = call.messages.filter(x => x.role === "tool").map(x => x.name);
      assert.ok(names.includes("opportunity_analyst"));
      assert.ok(names.includes("readiness_reviewer"));
      assert.ok(names.includes("bid_planner"));
    }},
  ];
  const { ctx, calls } = makeContext(steps);
  const result = await runAgent(ctx, "navigator", "Compare the fictional Microsoft 365 opportunity and give me a decision brief.", null, chain);
  assert.match(result.text, /67%/);
  assert.match(result.text, /fictional/);
  assert.equal(calls.length, steps.length);
  const begun = ctx.trace.events.filter(e => e.kind === "agent" && e.phase === "start").map(e => e.agent);
  assert.deepEqual(begun, ["navigator","opportunity_analyst","readiness_reviewer","bid_planner"]);
  assert.ok(!JSON.stringify(calls).includes("NEVER_SEND_THIS_TEST_VALUE"));
});

test("Agents expose only read-only site actions and their declared specialists", async () => {
  const { ctx } = makeContext([]);
  const navigator = await buildToolTable(ctx, ctx.network.getAgentSpec("navigator"), chain);
  assert.deepEqual([...navigator.toolByName.keys()].sort(), [
    "bid_planner","opportunity_analyst","readiness_reviewer","website_read_opportunity","website_read_workspace"
  ]);
  const specialist = await buildToolTable(ctx, ctx.network.getAgentSpec("bid_planner"), chain);
  assert.deepEqual([...specialist.toolByName.keys()].sort(), ["website_read_opportunity","website_read_workspace"]);
  assert.ok(ctx.actions.catalog(scope).every(action => action.effect === "read"));
});

test("The real runtime requires explicit consent before contacting an external peer", async () => {
  const { ctx } = makeContext([]);
  const external = "https://independent.example/network";
  let consentCount = 0, resolveCount = 0;
  ctx.requestConsent = async info => {
    consentCount++;
    assert.equal(info.peerOrigin, "independent.example");
    return "decline";
  };
  ctx.resolveRemote = async () => { resolveCount++; throw new Error("Should never contact declined peer"); };
  const reply = await dispatchToolCall(ctx, { kind: "remote", url: external, label: "Independent network",
    callerSpec: ctx.network.getAgentSpec("navigator") }, { request: "Analyze a public notice" }, null, chain);
  assert.match(reply,/declined/i);
  assert.equal(consentCount,1);
  assert.equal(resolveCount,0);
});

test("A consented external-network handoff filters private context in both directions", async () => {
  const { ctx } = makeContext([]);
  const external = "https://independent.example/network";
  let approved = false;
  ctx.requestConsent = async () => { approved = true; return "allow"; };
  ctx.resolveRemote = async () => {
    assert.equal(approved, true, "Consent must occur before resolving remote");
    return { async invoke(req) {
      assert.deepEqual(req.sly_data, {});
      assert.match(req.user_message.text, /public notice/);
      return { result: { text: "Peer fixture result.", presentation: null }, slyData: { forbidden: "private fixture" } };
    }};
  };
  const reply = await dispatchToolCall(ctx, { kind:"remote",url:external,label:"Independent network",
    callerSpec:ctx.network.getAgentSpec("navigator") }, {request:"Review this public notice."},null,chain);
  assert.equal(reply.text,"Peer fixture result.");
  assert.deepEqual(ctx.slyData,{private_test_token:"NEVER_SEND_THIS_TEST_VALUE"});
});
