// The US step guide. Code reads it to decide the steps. No agent can change it.
// Steps follow the official pages in `sources`, read on the `checked` date.
// In `say`, {fact} is filled in from the case. A line that starts with "?" is left out
// while one of its facts is missing.

export const GUIDE = {
  country: "United States",
  checked: "2026-12-23",

  sources: {
    ftc: { name: "FTC: What to do if you were scammed", url: "https://consumer.ftc.gov/articles/what-do-if-you-were-scammed" },
    ic3: { name: "FBI IC3: Frequently asked questions", url: "https://www.ic3.gov/Home/FAQ" },
    recovery: { name: "FTC: Refund and recovery scams", url: "https://consumer.ftc.gov/articles/refund-and-recovery-scams" },
  },

  // Who to contact first depends only on how the person paid.
  methods: {
    bank: {
      label: "Bank transfer",
      hint: "Including a transfer inside your bank's app",
      phrase: "bank transfer",
      who: "Your bank or credit union",
      find: "Use the number on the back of your debit card, or your bank's app. Don't search for the number online.",
      say: [
        "I was tricked into sending money to a scammer. I need your fraud team.",
        "I sent {amount} on {when} to {recipient}.",
        "?The reference number is {reference}.",
        "Please try to reverse the payment and refund me.",
        "Can you contact the bank or app that received it?",
        "What is my case number, and when should I call back?",
      ],
      receiver: true,
    },
    app: {
      label: "Payment app",
      hint: "An app that isn't your bank's",
      phrase: "payment app",
      who: "The payment app you used",
      find: "Open the app and look for Help, or for a way to report the payment. Don't search for the number online.",
      say: [
        "I was tricked into sending money to a scammer. I want to report the payment.",
        "I sent {amount} on {when} to {recipient}.",
        "?The reference number is {reference}.",
        "Please try to reverse the payment and refund me.",
        "What is my case number, and when will I hear back?",
      ],
      receiver: true,
    },
    card: {
      label: "Credit or debit card",
      hint: "Typed in, tapped or swiped",
      phrase: "card",
      who: "The bank that issued your card",
      find: "Use the number on the back of your card, or your card's app. Don't search for the number online.",
      say: [
        "A scammer tricked me into paying with my card. I need your fraud team.",
        "The payment was {amount} on {when} to {recipient}.",
        "?The reference number is {reference}.",
        "Please refund the payment.",
        "Should I get a new card number?",
        "What is my case number, and when should I call back?",
      ],
    },
    wire: {
      label: "Wire transfer company",
      hint: "Not a bank",
      phrase: "wire transfer",
      who: "The wire transfer company",
      find: "Use the number on your receipt, or type the company's web address in yourself.",
      say: [
        "A scammer tricked me into sending a wire transfer.",
        "I sent {amount} on {when} to {recipient}.",
        "?The reference number is {reference}.",
        "Please stop the transfer and refund my money.",
        "What is my case number, and when should I call back?",
      ],
    },
    gift: {
      label: "Gift card",
      hint: "You read out or sent the numbers",
      phrase: "gift card",
      who: "The company that issued the gift card",
      find: "Use the number on the back of the gift card.",
      say: [
        "A scammer tricked me into giving them the number and PIN from this gift card.",
        "The card was worth {amount}. I shared the numbers on {when}.",
        "Please refund my money.",
        "What is my case number, and when should I call back?",
      ],
      keep: "Keep the gift card and the receipt. You may need them for your claim.",
    },
    crypto: {
      label: "Crypto",
      hint: "An exchange, a wallet or a crypto ATM",
      phrase: "cryptocurrency",
      who: "The exchange or ATM company you used",
      find: "Use the help page inside your exchange account, or the number printed on the ATM.",
      say: [
        "This was a fraudulent transaction. A scammer tricked me into it.",
        "I sent {amount} on {when} to {recipient}.",
        "?The transaction ID is {reference}.",
        "Please reverse the transaction and refund my money.",
        "What is my case number, and when should I check back?",
      ],
    },
    cash: {
      label: "Cash by mail",
      hint: "US mail or a delivery company",
      phrase: "cash in the mail",
      who: "US Postal Inspection Service, or the delivery company",
      find: "For US mail, call 1-877-876-2455. For another delivery company, use the number on your receipt.",
      say: [
        "A scammer tricked me into mailing cash.",
        "I sent {amount} on {when} to {recipient}.",
        "?The tracking number is {reference}.",
        "Can you stop the package before it is delivered?",
        "What is my case number?",
      ],
      keep: "US mail can sometimes be stopped before delivery, for a fee.",
    },
  },

  // After the first contact. `receiver` is only for methods with `receiver: true`.
  steps: {
    receiver: {
      title: "The bank or app that got the money",
      find: "Its name is on your receipt. Type its web address in yourself and look for how to report fraud.",
      say: [
        "I am not your customer. A scammer used an account with you to take my money.",
        "The payment was {amount} on {when}, to {recipient}.",
        "?The reference number is {reference}.",
        "Please check that account and hold any money that is still there.",
        "I know you can't tell me who owns it. Please give me a reference number.",
      ],
      source: "ftc",
    },
    ic3: {
      title: "FBI Internet Crime Complaint Center",
      find: "Fill in the form yourself at ic3.gov.",
      link: { label: "Open ic3.gov", url: "https://www.ic3.gov/" },
      form: true,
      warn: [
        "Save or print your copy right after you submit. That page is your only chance.",
        "The form takes no attachments. Keep your receipts and messages safe.",
        "The FBI does not send updates, so silence doesn't mean it was ignored.",
      ],
      source: "ic3",
    },
    ftc: {
      title: "Federal Trade Commission",
      find: "Fill in the form yourself at ReportFraud.ftc.gov.",
      link: { label: "Open ReportFraud.ftc.gov", url: "https://reportfraud.ftc.gov/" },
      form: true,
      source: "ftc",
    },
    police: {
      title: "Your local police",
      find: "Use the non-emergency number. If you are in danger, call 911.",
      say: [
        "I want to report a scam and get a report number.",
        "I sent {amount} on {when} to {recipient}.",
        "?The payment reference is {reference}.",
        "My bank may ask for the report number. How do I get a copy?",
      ],
      source: "ic3",
    },
    protect: {
      title: "Protect what they could still use",
      find: "Do the ones that fit what you shared.",
      checks: [
        "Shared a password? Change it everywhere you use it, and turn on two-step login.",
        "Shared your Social Security number? Go to IdentityTheft.gov.",
        "Gave someone access to your computer or phone? Follow the FTC's steps for that.",
        "Stop replying to the scammer. Keep the messages.",
      ],
      link: { label: "Open the FTC's steps", url: "https://consumer.ftc.gov/articles/what-do-if-you-were-scammed" },
      source: "ftc",
    },
  },
};
