// What other agent sites may use: the public rules, and for First Hour only, sending a report.
// A report opens a window on this company's site. The person checks the payment and types
// their own details there. The other site gets back only a reference and the result.
import { open, show, WINDOW_ART } from "../js/art.js";
import { COMPANY } from "../js/company.js";
import { findPayment, heldCents, money } from "../js/desk.js";
import { formHtml } from "../js/markup.js";
import { button, el, result, wire } from "../js/report-form.js";
import { PAYMENT_SCHEMA, rulesAction } from "../js/shared-actions.js";

// The other site closes this window as soon as it has the answer. Leave time to read it here first.
const READ_MS = 5000;

export const CALLERS = ["{{FIRST_HOUR_ORIGIN}}"];

function hostOf(origin) {
  try {
    return new URL(origin).host;
  } catch {
    return "another site";
  }
}

/** The window's words, as in the page. The style sheet must be there first, or it flashes unstyled. */
async function draw(main, art) {
  const styles = el("link", { rel: "stylesheet", href: new URL("../styles.css", import.meta.url).href });
  const ready = new Promise((resolve) => { styles.onload = styles.onerror = resolve; });
  document.head.append(styles, el("meta", { name: "viewport", content: "width=device-width, initial-scale=1" }));
  await ready;
  document.documentElement.lang = "en";
  document.body.className = "window";
  const label = el("p", { className: "made-up body-4", textContent: "This company is made up for a demo. " });
  label.append(el("span", { textContent: "No real money or accounts." }));
  const brand = el("p", { className: "brand title-3" });
  brand.innerHTML = `{{MARK}}`;
  brand.append(COMPANY.name);
  document.body.append(label, el("header", { className: "window-bar" }, brand), main, art);
}

function sendReport(args, context) {
  const found = findPayment(args);
  if (!found.ok) return found;
  const { payment } = found;
  const caller = hostOf(context?.callerOrigin);
  return new Promise((resolve) => {
    document.title = COMPANY.name;
    const main = el("main");
    const art = el("div", { className: "art", innerHTML: WINDOW_ART });
    art.setAttribute("aria-hidden", "true");
    const finish = (decision) => {
      const answer = () => resolve({ ok: true, company: `${COMPANY.name} (made up, no real money)`, ...decision });
      show(art, decision, { held: heldCents(payment), total: payment.cents, money });
      main.replaceChildren(result(decision, button("Back to the chat", answer)), el("p", { className: "hint body-6", textContent: `This window closes by itself. The chat on ${caller} gets the reference and the result, not your details.` }));
      main.querySelector("h2").focus();
      setTimeout(answer, READ_MS);
      // The report is made. Someone who closes the window early must still get its reference.
      for (const leaving of ["beforeunload", "pagehide"]) addEventListener(leaving, answer);
    };
    const cancel = () => {
      main.replaceChildren(el("h1", { className: "heading-5", textContent: "Nothing was sent" }), el("p", { className: "body-3", textContent: "You can close this window." }));
      resolve({ ok: false, reason: `The person chose not to send it in ${COMPANY.name}'s window. Nothing was done.` });
    };
    const fact = (term, text) => el("div", {}, el("dt", { className: "body-6", textContent: term }), el("dd", { className: "body-1", textContent: text }));
    const holder = el("div", { innerHTML: formHtml({ cancel: true }) });
    const form = holder.firstElementChild;
    wire(form, { getPayment: () => found, onDone: finish, onCancel: cancel });
    main.append(
      el("h1", { className: "heading-4", textContent: COMPANY.heading }),
      el("p", { className: "body-3", textContent: `The assistant on ${caller} asked us to open this. Check the payment, then add your details here, not in the chat.` }),
      el("dl", { className: "slip facts" },
        fact("Reference", payment.reference), fact("Amount", money(payment.cents)),
        fact("Sent", new Date(`${args.date}T12:00`).toLocaleDateString("en-US", { dateStyle: "long" }))),
      form,
    );
    draw(main, art).then(() => {
      form.elements.name.focus();
      open(art);
    });
  });
}

export function registerActions(actions) {
  actions.register({ ...rulesAction, availability: "bridge", callerOrigins: ["*"] });
  actions.register({
    name: "send_fraud_report",
    description: `Send ${COMPANY.name} a report about one scam payment, for ${COMPANY.ask}. A window opens on this site, where the person checks the payment and types their own name and contact, so never ask for them. Returns once they send it or decline: with ok true, the reference, the outcome and a summary; with ok false, the reason.`,
    effect: "irreversible",
    availability: "bridge",
    callerOrigins: CALLERS,
    confirmsInWindow: true,
    inputSchema: PAYMENT_SCHEMA,
    execute: sendReport,
  });
}
