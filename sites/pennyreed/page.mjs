// The words and the parts of the page that only Pennyreed has. build.mjs puts them in
// sites/company/index.html. Amounts and answers come from the fraud desk's own rules.
import { stack } from "./js/art.js";

const TITLES = { held: "All of it is still here", "partly held": "Some of it is gone", "already gone": "None of it is left" };

export default ({ SAMPLES, findPayment, decide, heldCents }) => {
  const outcomes = SAMPLES.map(({ reference, amount }) => {
    const { payment } = findPayment({ reference, amountDollars: amount.replace(/[$,]/g, "") });
    return { reference, amount, share: heldCents(payment) / payment.cents, ...decide(payment), payment };
  }).sort((a, b) => b.share - a.share);
  return {
    MARK: `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="6" width="28" height="20" rx="2"/><path class="turns" d="M5 9.5v13M8.5 9.5v13M13.25 9.5v13M18.75 9.5v13M23.5 9.5v13M27 9.5v13"/></svg>`,
    THEME: "#8c3b16",
    CTA: "Ask for a hold",
    HEADLINE: "Ask us to hold money <br>a scammer took.",
    LEAD: "If the money is still in a Pennyreed account, we'll stop it from leaving. If some of it is gone, we'll tell you how much.",
    NEVER: "It's free, and we'll never ask you for a password, PIN or code. We can't tell you who owns an account.",
    WHAT_LINK: "What can happen",
    WHAT_HEADING: "What can happen to the money",
    WHAT: `<ul class="outcomes">${outcomes.map(({ amount, reference, share, outcome, summary }) => `
          <li class="sample">
            ${stack(share, 40, 3)}
            <h3 class="heading-5">${TITLES[outcome]}</h3>
            <p class="body-3">${summary}</p>
            <button type="button" class="button button-md quiet" data-try="${reference}">Try it with ${amount}</button>
          </li>`).join("")}
        </ul>`,
    TAGLINE: "Ridges on a coin show when someone has shaved a piece off. We show you what is gone, and hold what is left.",
    QUESTIONS: [
      ["Is a hold a refund?", "No. A hold stops the money from leaving the account. It isn't a refund yet, and nobody can promise you one."],
      ["What if the money is already gone?", "We tell you, and we log your report. You still get a reference to keep with your other reports."],
      ["What do you need from me?", "The payment's reference, the exact amount and the date. Then your name, and an email or phone number."],
      ["Can you tell me who has my money?", "No. We never say who owns an account."],
      ["What does First Hour see?", "Our reference and what we did. When First Hour sends you here, you type your name and contact in our own window, and no assistant sees them."],
      ["Is this a real payment app?", "No. Pennyreed is made up for a demo. No money moves, and nobody reads what you type in the form."],
    ],
    CLOSING_HEADING: "It may still be here. <br>Ask us to hold it.",
    CLOSING: "We can find the payment with the reference, the exact amount and the date.",
  };
};
