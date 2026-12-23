// Draws the halftone dial: 60 spokes of dots, one per minute mark on a clock.
// The wedge from 12 to 1, the first hour, is ink. After it the dots shrink all the way round:
// sooner is better, but there is never a point where nothing is left.
// Run: node brand/make-dial.mjs. It writes sites/first-hour/dial.svg.
import { writeFile } from "node:fs/promises";

const SPOKES = 60;
const RINGS = 17;
const FIRST = 96; // radius of the inner ring
const STEP = 1.105; // each ring is this much further out, so the cells stay square
const n = (value) => String(Math.round(value * 10) / 10);

const dots = { ink: [], rest: [] };
for (let spoke = 0; spoke < SPOKES; spoke += 1) {
  const degrees = (spoke + 0.5) * (360 / SPOKES);
  const angle = (degrees * Math.PI) / 180;
  const first = degrees < 30;
  const size = first ? 0.42 : 0.46 - 0.36 * ((degrees - 30) / 330) ** 0.75;
  for (let ring = 0; ring < RINGS; ring += 1) {
    const radius = FIRST * STEP ** ring;
    const cell = (radius * 2 * Math.PI) / SPOKES;
    (first ? dots.ink : dots.rest).push(`<circle cx="${n(500 + radius * Math.sin(angle))}" cy="${n(500 - radius * Math.cos(angle))}" r="${n(cell * size)}"/>`);
  }
}
await writeFile("sites/first-hour/dial.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000"><g fill="#ebb400">${dots.rest.join("")}</g><g fill="#131209">${dots.ink.join("")}</g></svg>\n`);
