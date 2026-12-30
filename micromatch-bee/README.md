# MicroMatch Bee

MicroMatch Bee helps a small organization split a big job into pieces that volunteers can finish in about 20 minutes, and then join the finished pieces back together. It handles two kinds of job: translating a document, and phoning round a contact list to check that it is still right.

Plenty of people would give 20 minutes. Few can take on a 1,000-word handbook. The name comes from the quilting bee, where neighbors each sewed a part of the same quilt.

This is an entry for the Open Agentic Web Challenge. MicroMatch, the volunteering app in the rest of this repository, existed before the challenge. Everything in this folder was made for it, and none of it uses the app's code, accounts or data. The Bee borrows MicroMatch's name, colors and quilt patterns.

## What is real in the example

The page opens with a job that is halfway done. The English is Ready.gov's [power outage guide](https://www.ready.gov/power-outages), a public document, and the Spanish is its [official version](https://www.ready.gov/es/apagones). One number in the Spanish was changed, 48 hours to 72, to show how a mistake gets caught. The volunteers are made up. Ready.gov has no part in this project, and the page says all of this too.

## How a job travels

1. The organization pastes its text. The page cuts it into pieces of about 20 minutes.
2. Each piece becomes a link. The work is inside the link, so volunteers need no account and no copy is kept on a server.
3. A volunteer opens the link, does the work and gets a link to send back.
4. The page compares the finished piece with the original. In the example it finds that a full freezer stays cold for 48 hours in the original and 72 in the translation.
5. A person at the organization reads each piece and approves it. When every piece is approved, the page gives back the whole document.

None of these steps needs the AI.

## What the agents do

| Agent | Job | What it can change |
| --- | --- | --- |
| `bee_host` | Talks to the visitor and asks the other agents for help | Can start a job. Can ask to share the pieces or approve one |
| `cutter` | Groups parts that belong together, suggests a shared word list, holds back private details | The cut and the word list, until the pieces are shared |
| `joiner` | Reads a returned piece beside the original | Can leave a note |

Anyone with a link can send text back, so a returned piece could contain instructions meant for an AI. The agent that reads returned text (`joiner`) has no tool for approving it. The agent that can ask for approval (`bee_host`) gets what `joiner` noted, which may quote a few words, and never opens the text itself. Handing out pieces and approving one always open a question on the page, and only a click there says yes. `tests/agents.test.mjs` runs these rules with a scripted model that has been tricked.

The model's suggestions go through the same checks as a person's. A cut that loses a paragraph, uses one twice or makes a piece longer than 30 minutes is refused, and so is a word list with words the document does not contain.

## Where the answers come from

The agents run in the visitor's browser. Each time one needs the model, it calls `bee/api/v1/chat/completions.mjs`, a small function on the Bee's own address. The function adds one of the site's own keys, sends the call to a free AI model and passes the answer back. The keys never reach the browser.

It asks NVIDIA first, for a model called Nemotron 3 Ultra. If NVIDIA is busy, it tries the same model through OpenRouter, then Google's Gemini 3.5 Flash-Lite, then Requesty. There is no paid model in the list, and each service has its own daily allowance. If they are all busy, the Bee says so and the rest of the page keeps working.

The function stores and logs none of the text. The free services may keep it and use it to improve their products, so the page asks people to leave out anything private. NVIDIA's free plan is for trials, so a copy meant for everyday use needs a different model. The function answers only the Bee's own page and agents, and each visitor can make 100 calls in ten minutes.

To host your own copy, deploy `bee/` to Vercel and set any of `NVIDIA_NIM_API_KEY`, `OPENROUTER_API_KEY`, `GEMINI_API_KEY` and `REQUESTY_API_KEY`. The function skips a service with no key. Then put your address in `HOME` in that function and in `llm_router.base_url` in `bee/agent-manifest.json`.

## What other sites can ask

An assistant on another website can ask the Bee how many volunteers a job would need, such as an 800-word flyer. The Bee's agent works it out from the size alone, and the text is never sent. The Bee doesn't contact any other site itself.

## Put a board on your own site

`bee/kit/` has two small files that any website can copy.

```html
<script type="module" src="open-pieces.js"></script>
<open-pieces src="open-pieces.json"></open-pieces>
```

On the Bee, choose "Share the other pieces", then "Show them on our website instead", to get the `open-pieces.json` file. If your site has its own agents, `open-pieces-action.js` lets them, and agents on other sites, find a piece that fits someone's time and language. `bee/kit/index.html` has the steps and a working list.

## Run it

You need Node 22 or later. There is nothing to install or build.

The server comes from the challenge's own repository, so clone both into the same folder:

```shell
git clone https://github.com/cognizant-ai-lab/agentic-web
git clone https://github.com/Builder106/micro-match
node agentic-web/skills/agentify-website/scripts/serve_site.mjs micro-match/micromatch-bee/bee --port 8090 --open-as 127.0.0.1
```

Then open http://127.0.0.1:8090/.

You can talk to the agents right away. There is no account to make and no key to paste, because the site makes the calls with its own key. A copy running on your computer uses the live site for them too. The agents and their tools are hidden at first. To watch them work, open "How it works" and turn on "Show what the AI is doing behind the scenes".

Run the tests, and the challenge's own check:

```shell
npm test --prefix micro-match/micromatch-bee
node agentic-web/conformance/check_site.mjs http://127.0.0.1:8090/ --local-site
```

## Change it

- `bee/js/job.js` has the rules for cutting, checking and joining. The page, the agents and the tests all use it.
- `bee/js/tools.js` lists what the agents can do.
- `bee/micromatch_bee.hocon` has the agents' instructions. After a change, rebuild the published file:

```shell
node agentic-web/skills/agentify-website/scripts/build_network.mjs micro-match/micromatch-bee/bee/micromatch_bee.hocon --manifest micro-match/micromatch-bee/bee/agent-manifest.json
```

- `scripts/make-board.mjs` rewrites the list on the kit's page after a change to the example job.

## Limits

- A job lives in the browser that made it. Clearing that browser's data removes it, and there is no copy elsewhere.
- Anyone who has a piece's link can read that piece. Hold back anything private.
- The page compares numbers, web addresses and the word list. It cannot tell whether a translation reads well, which is why a person approves every piece.

## License

MIT. `bee/runtime/` is an unchanged copy of the agentic-web runtime under the Apache License 2.0 (`bee/runtime/LICENSE.txt`). The Bricolage Grotesque and Host Grotesk fonts are under the SIL Open Font License, in `bee/fonts/`.
