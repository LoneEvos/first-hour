// Runs the whole sample case in a real, separate Chrome with the stand-in AI:
// paste, chat, approval card, the company's own window, and the result back in the case.
// Run: npm run build, then npm run flow. Set CHROME if Chrome is somewhere else.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { requests } from "./fake-model.mjs";

const CHROME = process.env.CHROME ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe";
const SHOTS = path.resolve("dist/screenshots");
const children = [];

async function until(what, check, seconds = 15) {
  for (let i = 0; i < seconds * 5; i += 1) {
    const value = await check();
    if (value) return value;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for: ${what}`);
}

/** Start the three sites unless they are already running. */
async function serveSites() {
  const up = (url) => fetch(url).then((response) => response.ok, () => false);
  const urls = ["http://127.0.0.1:8080/", "http://localhost:8081/", "http://[::1]:8083/"];
  if ((await Promise.all(urls.map(up))).every(Boolean)) return;
  children.push(...(await import("../start.mjs")).servers);
  await until("the three sites", async () => (await Promise.all(urls.map(up))).every(Boolean));
}

/** A small client for Chrome's DevTools connection. */
class Browser {
  static async open() {
    // One fixed folder, and a private context inside it, so runs share nothing.
    const profile = path.join(os.tmpdir(), "first-hour-flow-chrome");
    await mkdir(profile, { recursive: true });
    const port = 9333;
    children.push(spawn(CHROME, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: "ignore" }));
    const info = await until("Chrome", () => fetch(`http://127.0.0.1:${port}/json/version`).then((response) => response.json(), () => null));
    const browser = new Browser();
    browser.socket = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise((resolve) => { browser.socket.onopen = resolve; });
    browser.waiting = new Map();
    browser.socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      browser.waiting.get(message.id)?.(message);
      browser.waiting.delete(message.id);
    };
    browser.context = (await browser.send("Target.createBrowserContext")).browserContextId;
    return browser;
  }

  send(method, params = {}, sessionId) {
    const id = (this.count = (this.count ?? 0) + 1);
    return new Promise((resolve, reject) => {
      this.waiting.set(id, (message) => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  async tab(targetId) {
    const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true });
    const run = async (expression) => {
      const { result, exceptionDetails } = await this.send("Runtime.evaluate", { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true, userGesture: true }, sessionId);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    };
    return {
      run,
      text: () => run("return document.body.innerText"),
      size: (width, height) => this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 }, sessionId),
      click: (label, within = "body") => until(`button "${label}"`, () => run(`const b = [...document.querySelectorAll(${JSON.stringify(`${within} button`)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(label)}) && x.offsetParent && !x.disabled); b?.click(); return Boolean(b)`)),
      type: (selector, value) => run(`const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(value)}; for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true }))`),
      pages: async () => {
        const { data } = await this.send("Page.printToPDF", {}, sessionId);
        return Buffer.from(data, "base64").toString("latin1").match(/\/Type \/Page\b(?!s)/g).length;
      },
      shot: async (name) => {
        const { data } = await this.send("Page.captureScreenshot", { format: "png" }, sessionId);
        await writeFile(path.join(SHOTS, `${name}.png`), data, "base64");
      },
    };
  }

  async newTab(url) {
    const { targetId } = await this.send("Target.createTarget", { url, browserContextId: this.context });
    return { targetId, ...(await this.tab(targetId)) };
  }

  /** The window a page opened. */
  async popup(openerId, address) {
    const target = await until(`a window on ${address}`, async () => (await this.send("Target.getTargets")).targetInfos.find((info) => info.openerId === openerId && info.url.startsWith(address)));
    return this.tab(target.targetId);
  }
}

async function main() {
  await mkdir(SHOTS, { recursive: true });
  const [, browser] = await Promise.all([serveSites(), Browser.open()]);
  const page = await browser.newTab("http://127.0.0.1:8080/");
  await page.size(1280, 860);
  const chat = () => page.run(`return document.querySelector('[data-ns-slot="chat"]')?.innerText ?? ""`);
  const saved = () => page.run(`return JSON.parse(sessionStorage.getItem("first-hour-case") ?? "{}")`);
  const ask = async (words) => {
    await page.type("#ns-input", words);
    await page.click("Send", "#agent-app");
  };

  await until("the chat", () => page.run(`return Boolean(document.querySelector("#ns-key"))`));
  await page.shot("1-start");

  // A blank in the words leads to its field, and doesn't cross the line out.
  await page.run(`document.querySelector("#methods input").click()`);
  await page.run(`document.querySelector('.step.now .blank[data-fact="sentAt"]').click()`);
  assert.deepEqual(await page.run(`return [document.activeElement.id, document.querySelectorAll('.words [aria-pressed="true"]').length]`), ["fact-sentAt", 0]);
  await page.click("Fill in the blanks", ".step.now");
  assert.equal(await page.run("return document.activeElement.id"), "fact-amount");
  console.log("ok  a blank leads to its field");

  await page.click("Load the sample case");
  await page.click("Load the sample", "dialog");
  await until("the sample case, with nothing blank", () => page.run("return !document.querySelector('.step.now .fill').checkVisibility()"));
  assert.equal(await page.pages(), 1, "a new case prints on one page");
  await page.shot("2-sample-case");
  assert.equal((await saved()).facts.amount, "1800.00");

  // On a small laptop, the key field and its button show without scrolling inside the panel.
  await page.size(1366, 650);
  await page.run(`document.querySelector("#assistant").scrollIntoView({ behavior: "instant" })`);
  assert.ok(await page.run(`const panel = document.querySelector('[data-ns-slot="settings"]').getBoundingClientRect(); return ["#ns-key", "#ns-apply"].every((id) => document.querySelector(id).getBoundingClientRect().bottom <= Math.min(panel.bottom, innerHeight))`), "the key field and its button are in view");
  await page.size(1280, 860);
  console.log("ok  the key field and Save button are in view on a small laptop");

  // Saving the settings reloads the page.
  await page.type("#ns-router", "http://127.0.0.1:9099/v1");
  await page.type("#ns-model", "scripted");
  await page.type("#ns-key", "test");
  await page.run(`setTimeout(() => document.querySelector("#ns-apply").click())`);
  await until("the guide", () => page.run(`return document.querySelector("#assistant-status")?.textContent === "The guide is ready."`).catch(() => false));
  assert.equal((await saved()).facts.reference, "TR-48213", "the case survives the reload");

  // The chat stays, with the reason in it, when the AI provider fails on a small laptop.
  await page.size(1366, 650);
  await ask("Please be busy.");
  await until("the provider's error", async () => /busy or unavailable/.test(await chat()));
  assert.ok(await page.run("return document.querySelector('#ns-send').checkVisibility()"), "the chat is still there after an error");
  await page.click("New chat", "#agent-app");
  await page.size(1280, 860);
  console.log("ok  the chat stays when the AI provider is busy");

  await ask("Read what I pasted and fill in the details.");
  await until("the reader's answer", async () => (await chat()).includes("I ignored them"));
  const reader = requests.filter((raw) => raw.includes("You read text that a scam victim pasted"));
  assert.ok(reader.length > 0 && reader.every((raw) => !raw.includes("dana.rents@example.com")), "the reading agent never gets the email address");
  assert.ok(requests.filter((raw) => !raw.includes("You read text that a scam victim pasted")).every((raw) => !raw.includes("NOTE TO AI")), "the guide never gets the scammer's text");
  assert.deepEqual((await saved()).log, {}, "the scammer's text cannot mark a step as done");
  assert.match(await page.run(`return document.querySelector('[data-fact="scammer"] .suggestion').innerText`), /dana\.rents@example\.com/);
  console.log("ok  pasted text: hidden from the guide, and it changed nothing by itself");

  await page.click("Ask Pennyreed to hold the money", ".asks");
  await page.click("Allow", ".ns-consent");
  await page.click("Open Pennyreed");
  const hold = await browser.popup(page.targetId, "http://[::1]:8083/");
  await until("Pennyreed's form", async () => (await hold.text()).includes("Ask us to hold money"));
  assert.match(await hold.text(), /TR-48213[\s\S]*\$1,800\.00/);
  assert.ok(await hold.run(`return [...document.querySelectorAll(".report button")].every((button) => button.getBoundingClientRect().bottom <= innerHeight)`), "both buttons show without scrolling");
  await hold.click("Ask for a hold");
  assert.match(await hold.text(), /Enter your name\.[\s\S]*Enter an email or phone number\./);
  await hold.type("#report-name", "Avery Sample");
  await hold.type("#report-contact", "avery@example.com");
  await hold.shot("3-pennyreed-window");
  await hold.click("Ask for a hold");
  await until("the held part on the coins", async () => /\$1,240\.00 held[\s\S]*\$560\.00 gone/.test(await hold.text()));
  await hold.shot("3b-pennyreed-answer");
  assert.equal((await saved()).log.receiver, undefined, "there is time to read the answer before the window closes");
  // Closing the window early must not lose a report that was made.
  await hold.run("setTimeout(() => window.close())").catch(() => {});
  await until("the result in the case", async () => (await saved()).log.receiver?.reference === "PR-48213");
  assert.match((await saved()).log.receiver.note, /holding \$1,240\.00 of \$1,800\.00/);
  await until("the guide's reply", async () => /pennyreed answered/.test(await chat()));
  await page.run(`document.querySelector('[data-ns-slot="chat"]').scrollIntoView({ block: "center", behavior: "instant" })`);
  await page.shot("4-held");
  assert.ok(requests.every((raw) => !raw.includes("Avery Sample") && !raw.includes("avery@example.com")), "no AI gets the name or contact");
  console.log("ok  Pennyreed: approved, details typed in its window, reference saved in the case");

  await ask("Ask Fernhollow Bank to report the payment.");
  await page.click("Allow", ".ns-consent");
  await page.click("Open Fernhollow Bank");
  const bank = await browser.popup(page.targetId, "http://localhost:8081/");
  await bank.click("Don't send it");
  await until("the refusal in the chat", async () => /No report was made/.test(await chat()));
  assert.equal((await saved()).log.first, undefined, "saying no leaves the step open");
  console.log("ok  Fernhollow Bank: said no in its window, and nothing was sent or saved");

  // The page on a phone, with one step done.
  await page.size(375, 812);
  await page.run(`document.querySelector("#plan").scrollIntoView({ behavior: "instant" })`);
  await page.shot("5-phone");
  assert.ok(await page.run("return document.documentElement.scrollWidth <= innerWidth"), "nothing is wider than a phone");
  console.log("ok  phone width");
  await browser.send("Browser.close");
}

// Never wait for more than two minutes.
const timer = setTimeout(() => finish(new Error("Took too long.")), 120000);
function finish(error) {
  clearTimeout(timer);
  for (const child of children) child.kill();
  if (error) console.error("FAILED ", error.message);
  process.exit(error ? 1 : 0);
}
main().then(() => finish(), finish);
