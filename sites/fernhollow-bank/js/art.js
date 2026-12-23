// Fernhollow Bank's map: the trail a report takes. Lit means "your report has got this far".
// The contour lines around it are map.svg, drawn by brand/make-map.mjs from the same points.
// The build puts ART in the page, and the window for other sites adds it itself.

/** Where the three points sit, in a box of 1000 by 500. */
export const POINTS = [[120, 330], [500, 170], [860, 330]];
const LABELS = ["Your report", "We ask", "They decide"];
const TRAIL = ["M120 330C200 330 330 60 500 170", "M500 170C660 270 700 330 860 330"];

const map = (name, lines) => `<svg class="${name}" viewBox="0 0 1000 500" preserveAspectRatio="none">${lines}</svg>`;
const line = (d, name) => `<path class="${name}" d="${d}"/>`;
const stops = POINTS.map(([x, y], i) => `<span class="stop body-5" style="left:${x / 10}%;top:${y / 5}%;--i:${i}"><i></i><b>${LABELS[i]}</b></span>`);
export const ART = map("whole-trail", TRAIL.map((d) => line(d, "trail")).join("")) + map("lit-trail", line(TRAIL[0], "trail-lit")) + stops.join("");
/** The window for other sites has the whole trail too. The end of the page has the lines alone. */
export const WINDOW_ART = ART;
export const END_ART = "";

/** The map needs no script to open. The style sheet does it. */
export function open() {}

/** Light the trail as far as the report has got. Without a decision, put it out again. */
export function show(art, decision) {
  art.classList.toggle("reported", Boolean(decision));
}
