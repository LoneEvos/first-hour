// What the assistant may do on the company's own page. It fills in the form, never sends it.
import { fillForm } from "./js/page.js";
import { PAYMENT_SCHEMA, rulesAction } from "./js/shared-actions.js";

export function registerActions(actions) {
  actions.register(rulesAction);
  actions.register({
    name: "fill_report_form",
    description: "Put a payment's reference, amount and date in the form on this page. Call it only when the visitor asks. It sends nothing: the visitor adds their details and sends it. Returns ok false with a reason if no payment matches.",
    effect: "write",
    inputSchema: PAYMENT_SCHEMA,
    execute: fillForm,
  });
}
