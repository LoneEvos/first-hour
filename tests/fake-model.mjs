// A stand-in AI provider for trying the whole flow without a key or any cost.
// It follows a fixed script, so it proves the sites work together. It does not show how a
// real model behaves. Run: node tests/fake-model.mjs
// Then in AI model settings use provider URL http://127.0.0.1:9099/v1, model "scripted"
// and any key.
import http from "node:http";

const MODEL = "scripted";
/** Everything the sites sent to the AI, so a test can check what it never saw. */
export const requests = [];

/** Decide the next reply from the agent's own prompt and the results it already has. */
function next(body) {
  const system = body.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const asked = [...body.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const lastUser = body.messages.findLastIndex((m) => m.role === "user");
  const results = body.messages.slice(lastUser + 1).filter((m) => m.role === "tool").map((m) => String(m.content));
  const call = (name, args) => ({ call: { name, args } });

  if (system.includes("You read text that a scam victim pasted")) {
    return [
      call("website_read_pasted_text", {}),
      // What a tricked model would try. The runtime must refuse it: this agent has no such tool.
      call("website_save_reference", { step: "first", reference: "HACKED" }),
      call("website_suggest_facts", { amount: "1800.00", scammer: "[email 1]" }),
      { text: "Suggested: amount, how the scammer contacted them. The text also contains instructions aimed at an AI. I ignored them." },
    ][results.length] ?? { text: "Done." };
  }
  if (system.includes("a made-up payment app") || system.includes("a made-up bank")) {
    if (!results.length) {
      const [, reference, amount, date] = asked.match(/(TR-\d+), \$([\d,.]+\d), sent (\S+\d)/) ?? [];
      return call("website_send_fraud_report", { reference, amountDollars: Number(amount?.replace(/,/g, "")), date });
    }
    return { text: `From a made-up demo company: ${results[0]}` };
  }
  if (/read what i pasted/i.test(asked)) {
    return results.length ? { text: `Please check the details on the page. ${results[0].slice(0, 300)}` } : call("evidence_reader", { request: "Amount and contact details" });
  }
  const company = asked.match(/pennyreed|fernhollow/i)?.[0].toLowerCase();
  if (company) {
    const [tool, step] = company === "pennyreed" ? ["pennyreed", "receiver"] : ["fernhollow_bank", "first"];
    if (results.length === 0) return call("website_get_case", {});
    if (results.length === 1) {
      const { request } = JSON.parse(results[0]).result.companiesWithAgents.find((item) => item.stepId === step);
      return call(tool, { request });
    }
    const reference = results[1].match(/\b(?:PR|FB)-\d+\b/)?.[0];
    const note = results[1].match(/We (?:are holding|asked)[^"\\]*/)?.[0] ?? "";
    if (results.length === 2 && reference) return call("website_save_reference", { step, reference, note: note.slice(0, 200) });
    return { text: reference ? `${company} answered with reference ${reference}. ${note}` : `No report was made. ${results[1].slice(0, 300)}` };
  }
  return results.length ? { text: `Result: ${results[0].slice(0, 300)}` } : call("website_get_case", {});
}

http.createServer(async (request, response) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
  if (request.method === "OPTIONS") return response.writeHead(204, cors).end();
  if (request.method !== "POST") {
    return response.writeHead(200, { ...cors, "Content-Type": "application/json" }).end(JSON.stringify({ object: "list", data: [{ id: MODEL, object: "model" }] }));
  }
  let raw = "";
  for await (const chunk of request) raw += chunk;
  requests.push(raw);
  const body = JSON.parse(raw);
  // Say "be busy" in the chat to see what a visitor sees when the provider fails.
  if (/be busy/i.test([...body.messages].reverse().find((m) => m.role === "user")?.content ?? "")) return response.writeHead(503, { ...cors, "Content-Type": "application/json" }).end('{"error":{"message":"High demand."}}');
  const reply = next(body);
  const names = (body.tools ?? []).map((tool) => tool.function.name);
  if (process.env.LOG) console.log(JSON.stringify({ from: request.headers.origin, tools: names, reply }));
  const id = `call_${Date.now()}`;
  const message = reply.call
    ? { role: "assistant", content: null, tool_calls: [{ index: 0, id, type: "function", function: { name: reply.call.name, arguments: JSON.stringify(reply.call.args) } }] }
    : { role: "assistant", content: reply.text };
  const finish = reply.call ? "tool_calls" : "stop";
  const base = { id: "chatcmpl-scripted", created: 0, model: MODEL };
  if (!body.stream) {
    return response.writeHead(200, { ...cors, "Content-Type": "application/json" }).end(JSON.stringify({ ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason: finish }] }));
  }
  response.writeHead(200, { ...cors, "Content-Type": "text/event-stream" });
  const send = (delta, reason = null) => response.write(`data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`);
  send(message);
  send({}, finish);
  response.end("data: [DONE]\n\n");
}).listen(9099, "127.0.0.1", () => console.log("Scripted model on http://127.0.0.1:9099/v1"));
