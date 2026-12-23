// The fraud desk's rules. The page, its agent and the window for other sites all use them.
// All payments here are made up. A real company would check its own systems instead.
import { COMPANY } from "./company.js";

const PAYMENTS = [
  { reference: "TR-48213", cents: 180000, leftCents: 124000 },
  { reference: "TR-55102", cents: 65000, leftCents: 65000 },
  { reference: "TR-60977", cents: 230000, leftCents: 0 },
];

export const SAMPLES = PAYMENTS.map(({ reference, cents }) => ({ reference, amount: money(cents) }));

export function money(cents) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

/** Find the payment. Both parts must match, so nobody can freeze a stranger's money. */
export function findPayment({ reference, amountDollars }) {
  // "tr 48213" and "48213" mean TR-48213.
  const wanted = String(reference ?? "").toUpperCase().replace(/\s/g, "").replace(/^(?:TR)?-?(?=\d)/, "TR-");
  const cents = Math.round(Number(amountDollars) * 100);
  const payment = PAYMENTS.find((item) => item.reference === wanted && item.cents === cents);
  if (payment) return { ok: true, payment };
  // The same words whichever part is wrong, so guessing reveals nothing.
  return { ok: false, reason: "We can't find a payment with that reference and amount. Check both on the receipt." };
}

/** How much of the payment is still in the account. */
export function heldCents(payment) {
  return Math.min(payment.leftCents, payment.cents);
}

/** Decide what happens to a reported payment. The same payment always gets the same answer. */
export function decide(payment) {
  const reference = `${COMPANY.prefix}-${payment.reference.replace(/\D/g, "")}`;
  const total = money(payment.cents);
  if (COMPANY.side === "sent") {
    return { reference, outcome: "return requested", summary: `We asked the receiving company to return ${total}. They decide, and it isn't a refund yet.` };
  }
  const held = heldCents(payment);
  if (held === 0) return { reference, outcome: "already gone", summary: `None of the ${total} is left in the account, so we could not hold it. We logged your report.` };
  if (held < payment.cents) return { reference, outcome: "partly held", summary: `We are holding ${money(held)} of ${total}. The rest had already left the account. A hold isn't a refund yet.` };
  return { reference, outcome: "held", summary: `We are holding all ${total}. A hold isn't a refund yet.` };
}

/** What is missing from the payment itself, by field. `today` is YYYY-MM-DD. */
export function paymentErrors({ reference, amountDollars, date }, today) {
  const errors = {};
  if (!String(reference ?? "").trim()) errors.reference = "Enter the reference.";
  if (!(Number(amountDollars) > 0)) errors.amountDollars = "Enter the amount, such as 1,800.00.";
  if (!date) errors.date = "Pick the date.";
  else if (date > today) errors.date = "This date is in the future.";
  return errors;
}

export function detailErrors({ name, contact }) {
  const errors = {};
  if (!String(name ?? "").trim()) errors.name = "Enter your name.";
  if (!/^\S+@\S+\.\S+$|^[+\d][\d ().-]{6,}$/.test(String(contact ?? "").trim())) errors.contact = "Enter an email or phone number.";
  return errors;
}

export function rules() {
  return {
    company: COMPANY.name,
    notice: "Made-up company for a demo. No real money or accounts.",
    weNeed: ["the payment's reference", "the exact amount", "the date it was sent"],
    theyTypeThemselves: ["name", "email or phone"],
    whatCanHappen: COMPANY.side === "sent"
      ? ["We ask the receiving company to return the money. They decide."]
      : ["We hold all of the money", "We hold the part that is still there", "Nothing is left to hold"],
    weNever: ["say who owns an account", "promise a refund", "ask for a password, PIN or code", "charge a fee"],
    samplePayments: SAMPLES,
  };
}
