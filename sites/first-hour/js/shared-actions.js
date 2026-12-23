// The one read any other site may use: who to contact first after a scam payment.
// It holds only public guidance and never touches a person's case.
import { firstSteps } from "./case.js";
import { GUIDE } from "./guide-us.js";

export const firstStepsAction = {
  name: "get_first_steps",
  description: `Get who to contact first after paying a scammer in the ${GUIDE.country}, how to find them safely, what to ask for, and where to report next. Based on official pages, with the source and date checked. Changes nothing.`,
  effect: "read",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["paidBy"],
    properties: {
      paidBy: { type: "string", enum: Object.keys(GUIDE.methods), description: "How the person paid. bank: from a bank or credit union, also when they used the bank's own app or website. app: a separate payment app that isn't a bank's. card: a credit or debit card. wire: a wire transfer company. gift: a gift card. crypto: cryptocurrency. cash: cash by mail." },
    },
  },
  execute: ({ paidBy }) => firstSteps(paidBy),
};
