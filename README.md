# First Hour

Help for the first hour after you send money to a scammer: who to contact, in what order, what to
say, and one place for your reference numbers. It works without AI. With your own AI key, a guide
can also read what you pasted and ask a company's own agent to hold the money.

**Try it:** https://first-hour-help.pages.dev/

Built for the Open Agentic Web Challenge.

## Run it

You need Node 22 or newer. There is nothing to install.

```
npm run build
npm start
```

Open http://127.0.0.1:8080. To see the agents work together, choose "Load the sample case", add an
AI key in the chat's settings, and send: `Ask Pennyreed to hold the $1,800.00 payment, reference TR-48213.`

## What is here

| Folder | What it is |
| --- | --- |
| `sites/first-hour` | The site and its two agents |
| `sites/company` and `sites/companies.mjs` | Two made-up companies that share one kit: Fernhollow Bank and Pennyreed. No real money or accounts. |
| `sites/fernhollow-bank` and `sites/pennyreed` | What only that company has: its words, its look and its art |
| `official` | The challenge's own tools, unchanged (Apache 2.0, see `official/LICENSE`) |
| `brand` | Scripts that draw the clock dial, Fernhollow Bank's map and the sharing picture. Run them from this folder after changing the brand. |
| `tests` | The checks below |
| `dist`, `dist-live` | Built sites, for this computer and for the web. Made by the build; don't edit. |

## Use it in your own site

**Ask it from your agents.** Any site can call one read-only action, `get_first_steps`: who to contact first
after a scam payment, how to find them safely, what to ask for, and where to report next. It knows seven ways
of paying and names its official source. It never shares a person's case. If your site uses the challenge's
kit, add `https://first-hour-help.pages.dev/first_hour` to your agent's `tools` and
`https://first-hour-help.pages.dev` to `allowed_peers`. The first address is for agents. In a browser, it opens this page.

**Copy the parts.** Plain JavaScript files, without a framework:

| File | What it gives you |
| --- | --- |
| `sites/first-hour/js/guide-us.js` | The US steps and the words to say, as data |
| `sites/first-hour/js/case.js` | Fills in the words, and refuses details an AI made up. Needs the other two. |
| `sites/first-hour/js/evidence.js` | Hides emails, phone numbers and long numbers before an AI reads a text |

The steps were checked against the FTC and FBI pages on December 23, 2026. Check them again before you
rely on them.

## How it keeps people safe

- **The scammer's text can't give orders.** One agent reads pasted text and can only suggest facts.
  A different agent can contact companies, and it never sees that text.
- **Agents can't make up facts.** The page refuses a suggested amount, name, number or contact that isn't
  in what you typed or pasted. It also writes the request to a company itself.
- **You confirm every fact.** An agent's suggestion waits on the page for your click.
- **Details stay where they belong.** Emails, phone numbers and long numbers in pasted text are
  hidden before any AI reads them. You type your name and contact only in the company's own window.
  Your chat messages and the facts you confirmed do go to the AI provider you choose.
- **You approve every contact.** A card shows what will be sent, then the company's window asks again.
- **Your case stays in your browser.** We run no server. Your AI key goes only to the provider you choose.

## Check it

```
npm test         rules for cases, agents and the two companies
npm run flow     the whole sample case in a separate Chrome, with a stand-in AI
npm run check    the challenge's own checker (npm start must be running)
```

The stand-in AI follows a fixed script. It shows the sites work together, not how a real model behaves.
With a real one, Gemini 3.5 Flash-Lite, the guide passed our 12 cases on December 23, 2026. Other models
are untested.

## Put it online

Each site needs its own address, because the companies must be separate from First Hour. We use three
Cloudflare Pages projects.

1. Create the projects, and put their exact addresses in `origins.json` under `live`. If yours have other
   names, change them in the `deploy` script in `package.json` too.
2. Delete `dist-live` if it exists, then run `npm run build:live`.
3. Run `npm run deploy`.
4. Check the result: `node official/conformance/check_site.mjs https://first-hour-help.pages.dev/`

Leave Cloudflare's Web Analytics off. The privacy page says nothing here tracks people.

## Limits

The steps are for the United States. First Hour can't get money back, make calls or send reports for
you, and it isn't legal advice.

## License

Apache 2.0, see `LICENSE`. The `official` folder comes from
[the challenge's repository](https://github.com/cognizant-ai-labs/agentic-web), under the same license. The
Geist font has its own, the SIL Open Font License, in `sites/first-hour/fonts/geist-license.txt`.
