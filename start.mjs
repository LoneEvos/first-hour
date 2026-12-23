// Serves the three built sites on three local addresses. Stop with Ctrl+C.
import { spawn } from "node:child_process";

const server = "official/skills/agentify-website/scripts/serve_site.mjs";

export const servers = [
  ["dist/first-hour", "--port", "8080", "--open-as", "127.0.0.1"],
  ["dist/fernhollow-bank", "--port", "8081", "--open-as", "localhost"],
  ["dist/pennyreed", "--host", "::1", "--port", "8083"],
].map((args) => spawn(process.execPath, [server, ...args], { stdio: "inherit" }));
