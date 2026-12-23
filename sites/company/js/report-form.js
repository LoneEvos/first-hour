// Makes the form in markup.js work, on the company's page and in its window for other sites.
// What the person types here never goes to an agent.
import { decide, detailErrors } from "./desk.js";

export function el(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

/**
 * `getPayment` returns {ok, payment}, or {ok: false} with `errors` by field, a `reason`, or both.
 * `onDone` gets the decision and the payment. `onCancel` runs when the person says no.
 */
export function wire(form, { getPayment, onDone, onCancel }) {
  const problem = form.querySelector(".problem");
  const say = (input, message = "") => {
    document.getElementById(`${input.id}-error`).textContent = message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  };
  const inputs = [...form.querySelectorAll("input")];
  form.addEventListener("input", ({ target }) => {
    // A payment that didn't match marks two fields. Changing either one clears both.
    const pair = problem.textContent && !["name", "contact"].includes(target.name) ? inputs.filter((input) => !["name", "contact"].includes(input.name)) : [target];
    if (pair.length > 1) problem.textContent = "";
    for (const input of pair) say(input);
  });
  form.querySelector("[data-cancel]")?.addEventListener("click", () => onCancel());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const found = getPayment();
    const wrong = { ...found.errors, ...detailErrors({ name: form.elements.name.value, contact: form.elements.contact.value }) };
    problem.textContent = found.reason ?? "";
    for (const input of inputs) say(input, wrong[input.name]);
    if (found.reason) for (const name of ["reference", "amountDollars"]) form.elements[name]?.setAttribute("aria-invalid", "true");
    const first = inputs.find((input) => input.getAttribute("aria-invalid") === "true");
    if (first) first.focus();
    else onDone(decide(found.payment), found.payment);
  });
}

/** The answer: our reference, what we did, and what to do next. */
export function result(decision, ...buttons) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", "icon pop");
  icon.setAttribute("aria-hidden", "true");
  icon.append(document.createElementNS(icon.namespaceURI, "use"));
  icon.firstChild.setAttribute("href", new URL("../icons.svg#check", import.meta.url).href);
  const heading = el("h2", { className: "heading-5", tabIndex: -1 }, icon, el("span", { textContent: `Your reference is ${decision.reference}` }));
  return el("section", { className: "result" }, heading, el("p", { className: "body-3", textContent: decision.summary }), el("div", { className: "buttons" }, ...buttons));
}

export function button(text, onClick, quiet = false) {
  const element = el("button", { type: "button", className: `button button-md${quiet ? " quiet" : ""}`, textContent: text });
  element.addEventListener("click", () => onClick(element));
  return element;
}
