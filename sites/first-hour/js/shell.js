// The page around the case: the menu, the current link, the rows that open, the examples that
// play once and the line that lights up on scroll. Nothing here is needed to use the steps.
import { settle } from "./motion.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const toggle = document.querySelector(".menu-toggle");
const menu = document.getElementById("menu");

function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  menu.classList.toggle("open", open);
  menu.inert = !open;
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || menu.inert) return;
  setMenu(false);
  toggle.focus();
});
matchMedia("(min-width: 56.01rem)").addEventListener("change", () => setMenu(false));

// Mark the section being read in the bar.
const links = [...document.querySelectorAll(".bar-links a")];
const current = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const link = links.find((item) => item.hash === `#${target.id}`);
    if (isIntersecting) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-50% 0px" });
for (const link of links) current.observe(document.querySelector(link.hash));

// A row stays under the pointer when opening it closes another one.
document.addEventListener("click", (event) => {
  const details = event.target.closest("summary")?.parentElement;
  if (details?.name) settle(details);
});

// The three examples act out the product once: a choice, the words filling in, the next step.
if (!still) {
  const play = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove("wait");
      play.unobserve(target);
    }
  }, { threshold: 0.6 });
  for (const sample of document.querySelectorAll(".sample")) {
    sample.classList.add("wait");
    play.observe(sample);
  }
}

// Words go from muted to full one at a time as the line scrolls up, and stay that way.
const line = document.querySelector("[data-reveal]");
if (!still) {
  const words = line.textContent.trim().split(/\s+/).map((word) => Object.assign(document.createElement("span"), { textContent: word, className: "dim" }));
  line.replaceChildren(...words.flatMap((word) => [word, " "]));
  let waiting = false;
  const light = () => {
    waiting = false;
    const { top, height } = line.getBoundingClientRect();
    // From the line's top at 80% of the window to its bottom at 45%.
    const progress = (innerHeight * 0.8 - top) / (innerHeight * 0.35 + height);
    words.slice(0, Math.max(0, Math.ceil(progress * words.length))).forEach((word) => word.classList.remove("dim"));
    if (progress >= 1) removeEventListener("scroll", onScroll);
  };
  const onScroll = () => {
    if (waiting || line.offsetParent === null) return;
    waiting = true;
    requestAnimationFrame(light);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}
