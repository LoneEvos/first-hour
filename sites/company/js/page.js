// The company's own page: a form anyone can use without the assistant.
import { open, show } from "./art.js";
import { findPayment, heldCents, money, paymentErrors, SAMPLES } from "./desk.js";
import { button, result, wire } from "./report-form.js";

const card = document.getElementById("report");
const ask = card.querySelector(".ask");
const done = card.querySelector(".done");
const form = card.querySelector("form");
const hint = document.getElementById("try-hint");
const art = document.querySelector(".hero .art");
const HINT = hint.textContent;

const plain = (amount) => amount.replace(/[$,\s]/g, "");
const day = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
form.elements.date.max = day();

function values() {
  const { reference, amountDollars, date } = form.elements;
  return { reference: reference.value, amountDollars: plain(amountDollars.value), date: date.value };
}

/** Swap the form for the answer, or back. */
function turn(decision, payment) {
  ask.hidden = Boolean(decision);
  done.hidden = !decision;
  show(art, decision, payment && { held: heldCents(payment), total: payment.cents, money });
  if (!decision) return;
  done.replaceChildren(result(decision, button("Copy the reference", async (pressed) => {
    try {
      await navigator.clipboard.writeText(decision.reference);
      pressed.textContent = "Copied";
    } catch {
      pressed.textContent = "Couldn't copy. Write it down.";
    }
    setTimeout(() => { pressed.textContent = "Copy the reference"; }, 2000);
  }), button("Report another payment", () => {
    form.reset();
    hint.textContent = HINT;
    turn(null);
    form.elements.reference.focus();
  }, true)));
  done.querySelector("h2").focus({ preventScroll: true });
  // On a phone the form is long, and the page may still be gliding to a field. Bring the answer
  // under the bar, one frame later, when the page has its new height.
  requestAnimationFrame(() => card.scrollIntoView());
}

wire(form, {
  getPayment: () => {
    const errors = paymentErrors(values(), day());
    if (Object.keys(errors).length) return { ok: false, errors };
    return findPayment(values());
  },
  onDone: turn,
});

// Give a typed amount back in one clean form.
form.elements.amountDollars.addEventListener("change", ({ target }) => {
  const amount = Number(plain(target.value));
  if (amount > 0) target.value = money(Math.round(amount * 100)).slice(1);
});

function fill({ reference, amountDollars, date }) {
  turn(null);
  const { payment } = findPayment({ reference, amountDollars });
  Object.entries({ reference: payment.reference, amountDollars: money(payment.cents).slice(1), date }).forEach(([name, value], i) => {
    const input = form.elements[name];
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    // The three fields light up one after another, every time.
    input.classList.remove("lit");
    void input.offsetWidth;
    input.style.setProperty("--i", i);
    input.classList.add("lit");
  });
  hint.textContent = "The payment is filled in. Now add any name and email.";
}

// Sample payments, in the form and further down the page.
document.addEventListener("click", ({ target }) => {
  const reference = target.closest("[data-try]")?.dataset.try;
  if (!reference) return;
  fill({ reference, amountDollars: plain(SAMPLES.find((sample) => sample.reference === reference).amount), date: day() });
  if (!card.contains(target)) document.querySelector(".hero").scrollIntoView();
});

/** Put a payment in the form for the assistant. The person adds their details and sends it. */
export function fillForm(payment) {
  const found = findPayment(payment);
  if (!found.ok) return found;
  fill(payment);
  document.dispatchEvent(new Event("formfilled"));
  return { ok: true, next: "The payment is in the form. The visitor adds their name and contact, then sends it." };
}

open(art);
