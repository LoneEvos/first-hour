// The two made-up companies. They share one kit, sites/company. What differs is here, and in a
// folder each: its words (page.mjs), its look (look.css) and its art (js/art.js).
export const COMPANIES = [
  {
    folder: "fernhollow-bank",
    network: "fernhollow_bank",
    origin: "BANK_ORIGIN",
    name: "Fernhollow Bank",
    kind: "bank",
    color: "#14593a",
    side: "sent",
    description: "Report a payment a scammer tricked you into sending from Fernhollow Bank, a made-up bank for a demo.",
    ask: "asking the receiving company to return the money",
    heading: "Tell us about a payment you were tricked into",
    button: "Report this payment",
    prefix: "FB",
  },
  {
    folder: "pennyreed",
    network: "pennyreed",
    origin: "APP_ORIGIN",
    name: "Pennyreed",
    kind: "payment app",
    color: "#8c3b16",
    side: "received",
    description: "Ask Pennyreed, a made-up payment app for a demo, to hold money a scammer tricked you into sending to one of its accounts.",
    ask: "holding any of that money still in the account",
    heading: "Ask us to hold money a scammer took",
    button: "Ask for a hold",
    prefix: "PR",
  },
];
