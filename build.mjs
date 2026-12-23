// Builds the three sites. Usage: node build.mjs [local|live]
// "local" goes to dist/. "live" goes to dist-live/ and uses the real addresses in origins.json.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, cp, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { COMPANIES } from "./sites/companies.mjs";

const run = promisify(execFile);
const SKILL = "official/skills/agentify-website";
const target = process.argv[2] ?? "local";
const origins = JSON.parse(await readFile("origins.json", "utf8"))[target];
if (!origins) throw new Error(`Unknown target "${target}". Use local or live.`);
for (const [name, origin] of Object.entries(origins)) {
  if (!origin || new URL(origin).origin !== origin) throw new Error(`Set ${target}.${name} in origins.json to an address such as https://example.pages.dev`);
}

const DIST = target === "live" ? "dist-live" : "dist";
// A local build may keep old files. A live one must not, or they would be published too.
if (target === "live" && existsSync(DIST)) throw new Error("Delete dist-live first, so no old file gets published.");

const text = /\.(html|js|json|css|svg|hocon)$/;

async function fill(folder, values) {
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !text.test(entry.name)) continue;
    const file = path.join(entry.parentPath, entry.name);
    const before = await readFile(file, "utf8");
    const after = before.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
      if (!(key in values)) throw new Error(`${file}: no value for {{${key}}}`);
      return values[key];
    });
    if (after !== before) await writeFile(file, after);
  }
}

/** Response headers for static hosts that read a _headers file, such as Cloudflare Pages. */
function headers(network) {
  const open = ["agent-manifest.json", `${network}.network.json`, "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"];
  return [
    ...open.map((file) => `/${file}\n  Access-Control-Allow-Origin: *`),
    "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer",
  ].join("\n") + "\n";
}

async function buildSite({ source, folder, network, hocon, values, extra }) {
  const out = path.join(DIST, folder);
  await cp(path.join("sites", source), out, { recursive: true });
  if (extra) Object.assign(values, await extra(out));
  if (hocon !== `${network}.hocon`) await rename(path.join(out, hocon), path.join(out, `${network}.hocon`));
  await fill(out, values);
  await cp(`${SKILL}/runtime`, path.join(out, "runtime"), { recursive: true });
  await writeFile(path.join(out, "_headers"), headers(network));
  // execFile rejects when the official build finds an error, and its text says what.
  const { stdout } = await run(process.execPath, [`${SKILL}/scripts/build_network.mjs`, path.join(out, `${network}.hocon`), "--manifest", path.join(out, "agent-manifest.json")]);
  const warnings = stdout.split("\n").filter((line) => /WARNING|ERROR/.test(line));
  console.log(`${folder}: built${warnings.length ? `\n  ${warnings.join("\n  ")}` : ""}`);
}

/** Put a company's own look, art and words on the shared kit. Returns what its pages say. */
async function dressCompany(company, out) {
  const own = path.join("sites", company.folder);
  await Promise.all([
    cp(own, out, { recursive: true, filter: (file) => !/(page\.mjs|look\.css)$/.test(file) }),
    // These are the same on all three sites.
    ...["fonts", "icons.svg", "js/motion.js", "js/shell.js"].map((file) => cp(path.join("sites/first-hour", file), path.join(out, file), { recursive: true })),
    appendFile(path.join(out, "styles.css"), `\n${await readFile(path.join(own, "look.css"), "utf8")}`),
    writeFile(path.join(out, "js/company.js"), `// Written by build.mjs from sites/companies.mjs.\nexport const COMPANY = ${JSON.stringify(company, null, 2)};\n`),
  ]);
  const load = (file) => import(pathToFileURL(path.resolve(file)));
  const [desk, { formHtml, samplesHtml }, { ART, END_ART }, { default: words }] = await Promise.all([load(`${out}/js/desk.js`), load(`${out}/js/markup.js`), load(`${out}/js/art.js`), load(`${own}/page.mjs`)]);
  const { QUESTIONS, ...page } = words(desk, origins);
  const row = ([question, answer]) => `
        <details name="questions"><summary class="title-1">${question} <svg class="icon caret" aria-hidden="true"><use href="icons.svg#caret-down"/></svg></summary><p class="body-3">${answer}</p></details>`;
  return { ...page, ART, END_ART, FORM: formHtml({ payment: true }), SAMPLES: samplesHtml(), QUESTIONS: QUESTIONS.map(row).join("") };
}

await mkdir(DIST, { recursive: true });
await Promise.all([
  buildSite({
    source: "first-hour",
    folder: "first-hour",
    network: "first_hour",
    hocon: "first_hour.hocon",
    values: {
      ...origins,
      // Content-Security-Policy cannot name [::1], so a local build allows any http address.
      CSP_LOCAL: target === "local" ? "http:" : "http://127.0.0.1:* http://localhost:*",
      CSP_FRAMES: target === "local" ? "http:" : `${origins.BANK_ORIGIN} ${origins.APP_ORIGIN}`,
    },
  }),
  ...COMPANIES.map((company) => buildSite({
    source: "company",
    folder: company.folder,
    network: company.network,
    hocon: "network.hocon",
    values: { ...origins, NAME: company.name, NETWORK: company.network, KIND: company.kind, COLOR: company.color, DESCRIPTION: company.description, ASK: company.ask },
    extra: (out) => dressCompany(company, out),
  })),
]).catch((error) => {
  console.error(error.stdout || "", error.stderr || "", error.message);
  process.exit(1);
});
