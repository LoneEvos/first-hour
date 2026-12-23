// Takes a picture of brand/og.html with Chrome. Run: node brand/make-og.mjs. Set CHROME if Chrome is somewhere else.
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe";
execFileSync(CHROME, ["--headless=new", "--hide-scrollbars", "--window-size=1200,630", "--allow-file-access-from-files", `--user-data-dir=${path.join(os.tmpdir(), "first-hour-og-chrome")}`, `--screenshot=${path.resolve("sites/first-hour/og.png")}`, pathToFileURL(path.resolve("brand/og.html")).href], { stdio: "ignore", timeout: 60000 });
