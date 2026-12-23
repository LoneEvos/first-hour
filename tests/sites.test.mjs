// Checks the built sites: the agents' limits and the made-up companies' rules.
// Run "npm run build" first.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const json = async (file) => JSON.parse(await readFile(new URL(`../dist/${file}`, import.meta.url), "utf8"));
const agent = (network, name) => network.tools.find((tool) => tool.name === name);

test("the agent that reads the scammer's text can only suggest facts", async () => {
  const network = await json("first-hour/first_hour.network.json");
  assert.deepEqual(agent(network, "evidence_reader").tools, ["website_read_pasted_text", "website_suggest_facts"]);
});

test("the agent that can contact companies cannot read the scammer's text", async () => {
  const network = await json("first-hour/first_hour.network.json");
  const guide = agent(network, "first_hour_guide");
  assert.ok(!guide.tools.includes("website_read_pasted_text"));
  assert.equal(guide.tools.filter((tool) => typeof tool === "string" && tool.startsWith("http")).length, 2);
});

test("First Hour may contact only the two demo companies", async () => {
  const manifest = await json("first-hour/agent-manifest.json");
  const { local } = JSON.parse(await readFile(new URL("../origins.json", import.meta.url), "utf8"));
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.allowed_peers, [local.BANK_ORIGIN, local.APP_ORIGIN]);
});

test("other sites get the public first steps and nothing about a case", async () => {
  const { registerActions } = await import("../dist/first-hour/bridge/bridge-actions.js");
  const shared = [];
  registerActions({ register: (action) => shared.push(action) });
  assert.deepEqual(shared.map((action) => action.name), ["get_first_steps"]);
  assert.match(shared[0].execute({ paidBy: "gift" }).contactFirst, /gift card/);
});

for (const [folder, expected] of [["pennyreed", ["partly held", "held", "already gone"]], ["fernhollow-bank", Array(3).fill("return requested")]]) {
  test(`${folder} needs a matching reference and amount, and answers the same way twice`, async () => {
    const { findPayment, decide } = await import(`../dist/${folder}/js/desk.js`);
    const cases = [["TR-48213", 1800], ["tr 55102 ", 650], ["60977", 2300]];
    assert.deepEqual(cases.map(([reference, amountDollars]) => decide(findPayment({ reference, amountDollars }).payment).outcome), expected);
    const wrongAmount = findPayment({ reference: "TR-48213", amountDollars: 1 });
    const wrongReference = findPayment({ reference: "TR-00000", amountDollars: 1800 });
    assert.equal(wrongAmount.ok, false);
    assert.equal(wrongAmount.reason, wrongReference.reason, "a wrong guess must not reveal which part was right");
    const { payment } = findPayment({ reference: "TR-48213", amountDollars: 1800 });
    assert.deepEqual(decide(payment), decide(payment));
  });

  test(`${folder} takes reports only from First Hour, and never through an agent's words`, async () => {
    const { registerActions } = await import(`../dist/${folder}/bridge/bridge-actions.js`);
    const shared = {};
    registerActions({ register: (action) => { shared[action.name] = action; } });
    const report = shared.send_fraud_report;
    assert.deepEqual(report.callerOrigins, ["http://127.0.0.1:8080"]);
    assert.equal(report.effect, "irreversible");
    assert.deepEqual(Object.keys(report.inputSchema.properties), ["reference", "amountDollars", "date"]);
    assert.equal(report.execute({ reference: "TR-1", amountDollars: 5, date: "2026-12-23" }).ok, false);
  });
}

for (const folder of ["pennyreed", "fernhollow-bank"]) {
  test(`${folder} says it is made up on every page, and never wears First Hour's yellow`, async () => {
    const read = (file) => readFile(new URL(`../dist/${folder}/${file}`, import.meta.url), "utf8");
    for (const file of ["index.html", "about.html", "404.html", "bridge/bridge-actions.js"]) {
      assert.match(await read(file), /This company is made up for a demo\./, file);
    }
    const styles = await read("styles.css");
    assert.match(styles, /\.made-up \{ position: sticky; top: 0;/, "the line stays on screen");
    assert.doesNotMatch(styles, /ffd028/i);
  });
}
