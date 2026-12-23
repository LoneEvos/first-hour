// Reads text the person pasted: receipts and the scammer's own messages.
// The text is untrusted. Nothing here runs it, and every fact found is only a suggestion.

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const SSN = /\b\d{3}-\d{2}-\d{4}\b/g;
const CARD = /\b\d(?:[ -]?\d){12,18}\b/g;
const PHONE = /(?:\+?\d{1,3}[ .-]?)?(?:\(\d{3}\)|\b\d{3})[ .-]?\d{3}[ .-]\d{4}\b/g;
const LONG_NUMBER = /\b\d{8,}\b/g;
const LINK = /\bhttps?:\/\/[^\s<>"']+/g;
const MONEY = /(?:US)?\$\s?(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)|\b(\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:\.\d{2})?)\s?(?:USD|dollars)\b/gi;
const REFERENCE = /\b(?:ref(?:erence)?|confirmation|transaction|trace|tracking)\b[ \t]*(?:id|no\.?|number|code|#)?[ \t]*[:#]?[ \t]*([A-Z0-9][A-Z0-9-]{4,39})\b/gi;
const RECIPIENT = /^[ \t]*(?:sent to|paid to|to|recipient|payee)[ \t]*:[ \t]*(.{2,80})$/im;
const DATE = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2},? \d{4})(?:(?:,| at|T)? ?\d{1,2}:\d{2}(?: ?[ap]\.?m\.?)?)?/i;

/** True when the digits pass the check that card numbers use. */
function isCardNumber(text) {
  const digits = text.replace(/\D/g, "");
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return digits.length >= 13 && digits.length <= 19 && sum % 10 === 0;
}

/** Say why a value must not be stored, or return "" when it is fine. */
export function secretProblem(text) {
  if (text.match(SSN)) return "That looks like a Social Security number. Please leave it out.";
  if ((text.match(CARD) || []).some(isCardNumber)) return "That looks like a full card number. Please leave it out.";
  return "";
}

/**
 * Hide personal details before an AI model reads the text. Placeholders such as [email 1]
 * are turned back into the real value on this device by `unmask`.
 */
export function mask(text) {
  const hidden = {};
  const counts = {};
  const hide = (kind) => (match) => {
    const known = Object.keys(hidden).find((key) => hidden[key] === match);
    if (known) return known;
    counts[kind] = (counts[kind] || 0) + 1;
    const key = `[${kind} ${counts[kind]}]`;
    hidden[key] = match;
    return key;
  };
  const masked = text
    .replace(SSN, "[removed]")
    .replace(CARD, (match) => (isCardNumber(match) ? "[removed]" : match))
    .replace(EMAIL, hide("email"))
    .replace(PHONE, hide("phone"))
    .replace(LONG_NUMBER, hide("number"));
  return { text: masked, hidden };
}

export function unmask(value, hidden) {
  return value.replace(/\[(?:email|phone|number) \d+\]/g, (key) => hidden[key] ?? key);
}

/** Turn a date found in text into the form a datetime-local field uses, or "". */
export function toLocalInput(text) {
  const hasTime = /\d:\d{2}/.test(text);
  // A bare ISO date is read as UTC by Date, so give it a local time.
  const clean = text.replace(/ at /i, " ").replace(/([ap])\.?m\.?$/i, "$1m").replace(/(\d)([ap]m)$/i, "$1 $2");
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(clean) ? `${clean}T00:00` : clean);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}T${hasTime ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : "12:00"}`;
}

/** Find likely facts without any AI. Returns only the facts it found. */
export function findFacts(text) {
  const found = {};
  const money = [...text.matchAll(MONEY)].map((m) => Number((m[1] || m[2]).replace(/,/g, "")));
  // The largest amount is usually the payment. Fees and balances are the common mistakes,
  // which is why the person confirms every fact.
  if (money.length) found.amount = String(Math.max(...money));
  const date = text.match(DATE);
  if (date) found.sentAt = toLocalInput(date[0]);
  const recipient = text.match(RECIPIENT);
  if (recipient) found.recipient = recipient[1].trim();
  const reference = [...text.matchAll(REFERENCE)].map((m) => m[1]).find((value) => /\d/.test(value));
  if (reference) found.reference = reference;
  const contacts = [...(text.match(EMAIL) || []), ...(text.match(PHONE) || []), ...(text.match(LINK) || [])];
  if (contacts.length) found.scammer = [...new Set(contacts.map((c) => c.trim()))].slice(0, 4).join(", ");
  for (const key of Object.keys(found)) if (!found[key]) delete found[key];
  return found;
}
