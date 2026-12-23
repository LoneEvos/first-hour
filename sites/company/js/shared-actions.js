// The payment details an agent may pass, and the read that anyone may use.
import { COMPANY } from "./company.js";
import { rules } from "./desk.js";

export const PAYMENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["reference", "amountDollars", "date"],
  properties: {
    reference: { type: "string", minLength: 3, maxLength: 40, description: "The payment's reference, such as TR-48213." },
    amountDollars: { type: "number", minimum: 0.01, maximum: 10000000, description: "The exact amount in dollars, such as 1800." },
    date: { type: "string", format: "date", description: "The date it was sent, as YYYY-MM-DD." },
  },
};

export const rulesAction = {
  name: "get_report_rules",
  description: `Read what ${COMPANY.name} needs to look into a scam payment, what can happen, what it never does, and the sample payments. Changes nothing.`,
  effect: "read",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  execute: rules,
};
