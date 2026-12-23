// The case: what happened, what is confirmed, and what to do next. No page code here,
// so the page, the agents and the tests all follow the same rules.
import { GUIDE } from "./guide-us.js";
import { findFacts, mask, secretProblem, unmask } from "./evidence.js";

export const FACTS = {
  amount: "Amount",
  sentAt: "When you sent it",
  recipient: "Who it went to",
  reference: "Payment reference",
  scammer: "How the scammer contacted you",
  story: "What happened",
};
const LIMITS = { amount: 20, sentAt: 16, recipient: 120, reference: 60, scammer: 300, story: 3000 };
const EVIDENCE_LIMIT = 20000;

export const money = (amount) => Number(amount).toLocaleString("en-US", { style: "currency", currency: "USD" });
const when = (sentAt) => new Date(sentAt).toLocaleString("en-US", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Check one fact. Returns {ok, value} or {ok: false, reason}. */
export function checkFact(name, raw) {
  if (!Object.hasOwn(FACTS, name)) return { ok: false, reason: "That is not a fact this site keeps." };
  let value = String(raw ?? "").trim();
  if (!value) return { ok: true, value: "" };
  if (value.length > LIMITS[name]) return { ok: false, reason: `Please keep it under ${LIMITS[name]} characters.` };
  const secret = secretProblem(value);
  if (secret) return { ok: false, reason: secret };
  if (name === "amount") {
    const number = Number(value.replace(/[$,\s]/g, ""));
    if (!(number > 0 && number < 1e8)) return { ok: false, reason: "Enter the amount in dollars, such as 1800." };
    value = number.toFixed(2);
  }
  if (name === "sentAt") {
    const time = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? new Date(value).getTime() : NaN;
    if (Number.isNaN(time)) return { ok: false, reason: "Enter a date and time." };
    if (time > Date.now() + 60000) return { ok: false, reason: "That time is in the future." };
  }
  return { ok: true, value };
}

// A receipt has to show a date or a clock time. A scammer's "tonight" says nothing about the payment.
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?";
const WRITTEN_TIME = new RegExp(`\\d[:/]\\d\\d|\\b\\d{4}-\\d\\d-|\\b${MONTH} \\d|\\d ${MONTH}|\\byesterday\\b`, "i");
const SAID_TIME = /\b(ago|now|just|today|tonight|morning|afternoon|evening|night|noon|midnight|last|week|month|(mon|tues|wednes|thurs|fri|satur|sun)day)\b|\d\s?[ap]\.?m/i;

/**
 * Whether a detail an agent suggests is really in what the person wrote or pasted. A real model
 * once made up a reference number and an email address, so this doesn't rely on its instructions.
 */
function isWritten(name, value, pasted, said) {
  const source = `${pasted}\n${said}`;
  const flat = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const number = (text) => Number(text.replace(/[$,]/g, ""));
  const amounts = [...source.matchAll(/(\d[\d,]*(?:\.\d+)?)\s?(k\b)?/gi)].map(([, digits, k]) => number(digits) * (k ? 1000 : 1));
  if (name === "amount") return amounts.includes(number(value));
  if (name === "sentAt") return WRITTEN_TIME.test(source) || SAID_TIME.test(said);
  const words = value.split(/[\s,;()]+/);
  // A story and a description may use other words, but not other numbers, emails or links.
  const exact = name === "recipient" || name === "reference" ? words.filter((word) => flat(word).length > 2) : words.filter((word) => /@|\d{3}|\w\.[a-z]{2}/i.test(word));
  return exact.every((word) => flat(source).includes(flat(word)) || amounts.includes(number(word)));
}

export class Case {
  constructor(saved = {}) {
    this.load(saved);
    this.onChange = () => {};
  }

  load(saved) {
    this.method = Object.hasOwn(GUIDE.methods, saved.method ?? "") ? saved.method : null;
    this.facts = {};
    for (const name of Object.keys(FACTS)) {
      const checked = checkFact(name, saved.facts?.[name]);
      this.facts[name] = checked.ok ? checked.value : "";
    }
    this.suggestions = {};
    this.evidence = String(saved.evidence ?? "").slice(0, EVIDENCE_LIMIT);
    this.log = { ...saved.log };
  }

  toJSON() {
    return { method: this.method, facts: this.facts, evidence: this.evidence, log: this.log };
  }

  changed(part) {
    this.onChange(part);
  }

  setMethod(id) {
    if (!Object.hasOwn(GUIDE.methods, id)) return { ok: false, reason: "Unknown way to pay." };
    this.method = id;
    this.changed("steps");
    return { ok: true };
  }

  setFact(name, raw) {
    const checked = checkFact(name, raw);
    if (!checked.ok) return checked;
    this.facts[name] = checked.value;
    delete this.suggestions[name];
    this.changed("facts");
    return checked;
  }

  /**
   * Offer facts for the person to confirm. Agents can only ever do this, never confirm.
   * `said` is what the person wrote in the chat. With it, one made-up detail refuses them all.
   */
  suggest(values, said) {
    const hidden = mask(this.evidence).hidden;
    if (said !== undefined) {
      const pasted = [this.evidence, ...Object.values(this.facts)].join("\n");
      const madeUp = Object.entries(values).filter(([name, raw]) => Object.hasOwn(FACTS, name) && raw && !isWritten(name, unmask(String(raw), hidden), pasted, said));
      if (madeUp.length) return { ok: false, reason: `Nothing was suggested. This is not in what the person wrote or pasted: ${madeUp.map(([name]) => FACTS[name]).join(", ")}. Leave out what you don't know, and never fill it in yourself.` };
    }
    const refused = {};
    for (const [name, raw] of Object.entries(values)) {
      const checked = checkFact(name, unmask(String(raw), hidden));
      if (!checked.ok) refused[name] = checked.reason;
      else if (checked.value && checked.value !== this.facts[name]) this.suggestions[name] = checked.value;
    }
    this.changed("facts");
    return { ok: true, waitingForYourOk: Object.keys(this.suggestions).map((name) => FACTS[name]), refused };
  }

  acceptSuggestion(name) {
    if (this.suggestions[name]) this.setFact(name, this.suggestions[name]);
  }

  dismissSuggestion(name) {
    delete this.suggestions[name];
    this.changed("facts");
  }

  setEvidence(text) {
    this.evidence = String(text).slice(0, EVIDENCE_LIMIT);
    return this.suggest(findFacts(this.evidence));
  }

  /** What an AI model may read: the pasted text with personal details hidden. */
  maskedEvidence() {
    return mask(this.evidence).text.slice(0, 8000);
  }

  /** The steps in order, each with its words and whether it is done. */
  steps() {
    if (!this.method) return [];
    const method = GUIDE.methods[this.method];
    const steps = [{ id: "first", title: method.who, find: method.find, say: method.say, warn: method.keep ? [method.keep] : [], source: "ftc" }];
    for (const [id, step] of Object.entries(GUIDE.steps)) {
      if (id !== "receiver" || method.receiver) steps.push({ id, ...step });
    }
    return steps.map((step) => ({ ...step, done: this.log[step.id] ?? null }));
  }

  nextStep() {
    return this.steps().find((step) => !step.done) ?? null;
  }

  /**
   * Fill a line's {facts}. Returns pieces, so the page can highlight what came from the
   * case and lead from a blank to its fact, or null when an optional line has a fact missing.
   */
  fill(line) {
    const optional = line.startsWith("?");
    const values = {
      amount: this.facts.amount && money(this.facts.amount),
      when: this.facts.sentAt && when(this.facts.sentAt),
      recipient: this.facts.recipient,
      reference: this.facts.reference,
    };
    const blanks = { amount: "how much", when: "when", recipient: "who it went to", reference: "reference" };
    const pieces = [];
    for (const part of line.replace(/^\?/, "").split(/(\{\w+\})/)) {
      const name = part.match(/^\{(\w+)\}$/)?.[1];
      if (!name) {
        if (part) pieces.push({ text: part });
      } else if (values[name]) {
        pieces.push({ text: values[name], fact: true });
      } else if (optional) {
        return null;
      } else {
        pieces.push({ text: blanks[name], blank: name === "when" ? "sentAt" : name });
      }
    }
    return pieces;
  }

  /** The words for one step, as lines of pieces. */
  words(step) {
    return (step.say ?? []).map((line) => this.fill(line)).filter(Boolean);
  }

  /** The same words as plain lines, for the guide agent to quote. */
  wordsToSay(step) {
    return step ? this.words(step).map((pieces) => pieces.map((piece) => (piece.blank ? `(${piece.text}?)` : piece.text)).join("")) : [];
  }

  /** The answers for an official form, in the order the FBI form asks for them. */
  formAnswers() {
    const { facts } = this;
    const method = this.method ? GUIDE.methods[this.method].phrase : "";
    return [
      ["Your name, address, phone and email", "Type these on the form. We don't ask for them."],
      ["How you paid", method],
      ["Transaction date", facts.sentAt && when(facts.sentAt), "sentAt"],
      ["Transaction amount and total loss", facts.amount && money(facts.amount), "amount"],
      ["Who received the money", facts.recipient, "recipient"],
      ["Payment reference", facts.reference, "reference"],
      ["What you know about the scammer", facts.scammer, "scammer"],
      ["What happened", facts.story, "story"],
    ].map(([label, value, fact]) => ({ label, value: value || "", fact }));
  }

  /** Record that a step was done. Works for the page's button and for an agent's result. */
  saveReference({ step, reference = "", person = "", note = "" }) {
    const target = this.steps().find((item) => item.id === step);
    if (!target) return { ok: false, reason: this.method ? "That step is not part of this case." : "First choose how you paid." };
    const secret = secretProblem(`${reference} ${person} ${note}`);
    if (secret) return { ok: false, reason: secret };
    this.log[step] = {
      reference: String(reference).trim().slice(0, 60),
      person: String(person).trim().slice(0, 80),
      note: String(note).trim().slice(0, 200),
      at: new Date().toISOString(),
    };
    this.changed("steps");
    return { ok: true, saved: target.title, next: this.nextStep()?.title ?? "Every step is done." };
  }

  undoStep(step) {
    delete this.log[step];
    this.changed("steps");
  }

  clear() {
    this.load({});
    this.changed("steps");
    return { ok: true };
  }

  /** The exact request for a company's agent, or what the person still has to confirm for it. */
  requestTo(ask) {
    const { reference, amount, sentAt } = this.facts;
    const missing = ["reference", "amount", "sentAt"].filter((name) => !this.facts[name]).map((name) => FACTS[name]);
    return missing.length ? { missing } : { request: `Please ${ask} payment ${reference}, ${money(amount)}, sent ${sentAt.slice(0, 10)}.` };
  }

  /** What the guide agent sees: confirmed facts only, and never the pasted text. */
  forAgent() {
    const facts = {};
    for (const [name, value] of Object.entries(this.facts)) if (value) facts[name] = value;
    return {
      now: new Date().toString(),
      paidBy: this.method,
      confirmedFacts: facts,
      waitingForTheirOk: Object.keys(this.suggestions).map((name) => FACTS[name]),
      hasPastedText: Boolean(this.evidence),
      steps: this.steps().map(({ id, title, done }) => ({ id, title, done: Boolean(done), reference: done?.reference || undefined, note: done?.note || undefined })),
      nextStep: this.nextStep()?.id ?? null,
      wordsForNextStep: this.wordsToSay(this.nextStep()),
    };
  }

  /** A plain copy of the whole case, to save or print. */
  toText() {
    const lines = [`First Hour case, saved ${new Date().toLocaleString("en-US")}`, "", "WHAT HAPPENED"];
    for (const { label, value } of this.formAnswers().slice(1)) lines.push(`${label}: ${value || "not filled in"}`);
    lines.push("", "WHO TO CONTACT");
    for (const [index, step] of this.steps().entries()) {
      lines.push(`${index + 1}. ${step.title}: ${step.done ? `done ${new Date(step.done.at).toLocaleString("en-US")}` : "not done yet"}`);
      if (step.done?.reference) lines.push(`   Reference: ${step.done.reference}`);
      if (step.done?.person) lines.push(`   Spoke with: ${step.done.person}`);
      if (step.done?.note) lines.push(`   Note: ${step.done.note}`);
    }
    lines.push("", "Anyone who asks for a fee to get your money back is running another scam.");
    return lines.join("\n");
  }
}

/** The first steps for a way to pay. Public facts only, so any other site may ask. */
export function firstSteps(paidBy) {
  const method = GUIDE.methods[paidBy];
  return {
    country: GUIDE.country,
    contactFirst: method.who,
    howToFindThem: method.find,
    askFor: method.say.filter((line) => !line.includes("{")),
    keep: method.keep ?? "",
    thenReportTo: Object.entries(GUIDE.steps).filter(([id]) => id !== "receiver" || method.receiver).map(([, step]) => step.title),
    warning: "Anyone who asks for a fee to get the money back is running another scam.",
    source: GUIDE.sources.ftc.url,
    checked: GUIDE.checked,
  };
}
