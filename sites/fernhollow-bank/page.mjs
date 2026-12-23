// The words and the parts of the page that only Fernhollow Bank has. build.mjs puts them in
// sites/company/index.html. Amounts and answers come from the fraud desk's own rules.
export default ({ SAMPLES, findPayment, decide }, { APP_ORIGIN }) => {
  const [{ reference, amount }] = SAMPLES;
  const answer = decide(findPayment({ reference, amountDollars: amount.replace(/[$,]/g, "") }).payment);
  return {
    MARK: `<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4c7.5 0 12 4.5 12 11.5S23 28 16 28 4 23.5 4 16.5 8.5 4 16 4z"/><g class="turns"><path d="M17 9.5c4.5 0 7 2.5 7 6.2s-3 7-7.5 7-7.5-2.7-7.5-6.3 3-6.9 7.5-6.9z"/><path d="M17.5 14c1.9 0 3 1 3 2.5s-1.3 3-3.2 3-3.3-1.1-3.3-2.7 1.6-2.8 3.5-2.8z"/></g></svg>`,
    THEME: "#11402b",
    CTA: "Report a payment",
    HEADLINE: "Tricked into a payment? <br>We'll ask for it back.",
    LEAD: "If you paid from a Fernhollow account, report it here. We ask the company that got your money to return it. They decide, so it isn't a refund yet.",
    NEVER: "No fee, and no password, PIN or code. We never say who owns an account.",
    WHAT_LINK: "Where it goes",
    WHAT_HEADING: "Where your report goes",
    WHAT: `<ol class="route">
          <li class="sample">
            <h3 class="heading-5">You report the payment</h3>
            <p class="body-3">The reference and the amount must match, so nobody can report a stranger's payment.</p>
            <dl class="slip body-3"><dt>Reference</dt><dd>${reference}</dd><dt>Amount</dt><dd>${amount}</dd></dl>
          </li>
          <li class="sample">
            <h3 class="heading-5">We ask for the money back</h3>
            <p class="body-3">Our request goes to the company that got it. You get our reference right away.</p>
            <dl class="slip body-3"><dt>Reference</dt><dd>${answer.reference}</dd><dt>Status</dt><dd>${answer.outcome[0].toUpperCase()}${answer.outcome.slice(1)}</dd></dl>
          </li>
          <li class="sample">
            <h3 class="heading-5">They decide</h3>
            <p class="body-3">It isn't a refund yet. Ask them for a hold too, because money can leave an account fast.</p>
            <p class="slip body-3">In this demo, the money went to Pennyreed. <a href="${APP_ORIGIN}/">Ask Pennyreed for a hold</a></p>
          </li>
        </ol>`,
    TAGLINE: "Your money went somewhere. We ask the company at the other end to send it back.",
    QUESTIONS: [
      ["Will I get my money back?", "Maybe. We'll ask the company that got it to send it back, but it's their decision. Nobody can promise you a refund."],
      ["What do you need from me?", "The payment's reference, the exact amount and the date you sent it. We'll also ask for your name and an email or phone number."],
      ["Can you tell me who got my money?", "No. We can't tell you who owns an account."],
      ["Do you charge for this?", "No, it's free. We'll never ask you for a password, PIN or code either."],
      ["What does First Hour see?", "It gets our reference number and what we did. You type your name and contact details in our own window, so First Hour and its AI guide don't see them."],
      ["Is this a real bank?", "No. Fernhollow Bank is made up for a demo. No money moves, and nobody reads what you type in the form."],
    ],
    CLOSING_HEADING: "Have the receipt? <br>Report it now.",
    CLOSING: "The reference, the exact amount and the date are all we need to find the payment.",
  };
};
