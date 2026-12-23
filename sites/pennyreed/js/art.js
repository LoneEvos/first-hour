// Pennyreed's coin, seen from its edge. Ridges were put on coins so that everyone could see when
// a piece had been shaved off. Here ridged copper is money that is still there, and smooth is
// money that is gone. The build puts ART in the page, and the window for other sites adds it.
const REEDS = 72;
const ROLL = 6;

/**
 * Where each ridge is when the coin has turned by `turn` ridges. They crowd together towards
 * both ends, as they do on a round coin. Turning by whole ridges looks the same as not turning.
 */
function ridges(count, turn = 0) {
  const shift = turn - Math.floor(turn);
  const at = (k) => Math.min(90, (180 * (k + shift)) / count - 90);
  const x = (degrees) => 500 + 500 * Math.sin((degrees * Math.PI) / 180);
  return Array.from({ length: count }, (_, k) => {
    const [from, to] = [at(k), at(k + 1)];
    // Light from the upper left, in four flat steps.
    const light = Math.cos(((from + to) / 2 + 28) * (Math.PI / 180));
    return { x: x(from), width: x(to) - x(from), tone: light > 0.9 ? 1 : light > 0.62 ? 2 : light > 0.24 ? 3 : 4 };
  });
}

const place = ({ x, width }) => `translate(${x.toFixed(2)})scale(${width.toFixed(3)} 1)`;

/** A coin with `share` of its ridges left, from 0 to 1. */
export function coin(share = 1, count = REEDS) {
  const reeds = ridges(count).map((reed, k) => `<use href="#reed" class="t${reed.tone}${reed.x + reed.width / 2 > share * 1000 ? " gone" : ""}" style="--i:${k}" transform="${place(reed)}"/>`);
  return `<svg class="coin" viewBox="0 0 1000 100" preserveAspectRatio="none"><defs><g id="reed"><path class="groove" d="M0 6h1.08v88H0z"/><path d="M-.06 0h1.12v7H-.06zM-.06 93h1.12v7H-.06zM.06 10h.62v80H.06z"/><path class="shine" d="M.06 10h.16v80H.06z"/></g></defs>${SMOOTH}${reeds.join("")}</svg>`;
}

// Under the ridges, the same coin with none: lit from the same side, in the same four steps.
const SMOOTH = `<g class="smooth"><path class="s4" d="M0 0h1000v100H0z"/><path class="s3" d="M0 0h872v100H0z"/><path class="s2" d="M8 0h693v100H8z"/><path class="s1" d="M96 0h385v100H96z"/><path class="s4" d="M0 7h1000v3H0zM0 90h1000v3H0z"/></g>`;
const LABELS = `<p class="left body-4"></p><p class="lost body-4"></p>`;

export const stack = (share, count, coins) => `<div class="stack">${coin(share, count).repeat(coins)}</div>`;

/** The first screen, the window for other sites, and the end of the page. */
export const ART = stack(1, REEDS, 4) + LABELS;
export const WINDOW_ART = stack(1, REEDS, 3) + LABELS;
export const END_ART = coin();

/** The coins roll in and settle, every other one the other way. They start from a whole ridge, so nothing jumps. */
export function open(art) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const coins = [...art.querySelectorAll(".coin")].map((item) => [...item.querySelectorAll("use")]);
  let start;
  const frame = (now) => {
    start ??= now;
    const time = Math.min(1, (now - start) / 1000);
    const turn = ROLL * (1 - time) ** 4;
    const ways = [-turn, turn].map((way) => ridges(REEDS, way));
    coins.forEach((reeds, i) => ways[i % 2].forEach((reed, k) => {
      reeds[k].setAttribute("transform", place(reed));
      reeds[k].setAttribute("class", reeds[k].getAttribute("class").replace(/t\d/, `t${reed.tone}`));
    }));
    if (time < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Leave only the ridges that match what is held. Without a decision, the coin is whole again. */
export function show(art, decision, { held, total, money } = {}) {
  const share = decision ? held / total : 1;
  const rest = ridges(REEDS);
  art.querySelectorAll("use").forEach((reed, i) => {
    const { x, width } = rest[i % REEDS];
    reed.classList.toggle("gone", x + width / 2 > share * 1000);
  });
  art.querySelector(".left").textContent = decision && held ? `${money(held)} held` : "";
  art.querySelector(".lost").textContent = decision && held < total ? `${money(total - held)} gone` : "";
}
