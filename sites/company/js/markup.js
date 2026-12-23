// The form, as text. The build puts it in the page, so it is there before any script runs, and
// the window for other sites uses the same one. Nothing a visitor typed ever goes in here.
import { COMPANY } from "./company.js";
import { SAMPLES } from "./desk.js";

const field = (name, id, label, attributes) => `
        <div class="field">
          <label class="body-4" for="${id}">${label}</label>
          <input id="${id}" name="${name}" ${attributes} aria-describedby="${id}-error">
          <p class="error body-4" id="${id}-error"></p>
        </div>`;

const PAYMENT = field("reference", "payment-reference", "Payment reference", `autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"`)
  + field("amountDollars", "payment-amountDollars", "Exact amount ($)", `autocomplete="off" inputmode="decimal" maxlength="14"`)
  + field("date", "payment-date", "Date it was sent", `type="date"`);
const DETAILS = field("name", "report-name", "Your name", `autocomplete="name" maxlength="120"`)
  + field("contact", "report-contact", "Email or phone", `autocomplete="email" maxlength="120"`);

/** `payment` asks for the payment too. `cancel` adds a way to say no. */
export const formHtml = ({ payment = false, cancel = false } = {}) => `<form class="report" novalidate>${payment ? `
      <div class="fields payment">${PAYMENT}
      </div>` : ""}
      <div class="fields details">${DETAILS}
      </div>
      <p class="problem error body-4" role="alert"></p>
      <div class="buttons"><button type="submit" class="button button-md">${COMPANY.button}</button>${cancel ? `<button type="button" class="button button-md quiet" data-cancel>Don't send it</button>` : ""}</div>
    </form>`;

/** The sample payments, to press. */
export const samplesHtml = () => SAMPLES.map(({ reference, amount }) => `<button type="button" class="try" data-try="${reference}"><span class="body-4">${reference}</span><span class="body-6">${amount}</span></button>`).join("");
