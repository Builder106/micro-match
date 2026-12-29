# MicroMatch Bee

MicroMatch Bee helps a small organization split a big job into pieces that volunteers can finish in about 20 minutes, and then join the finished pieces back together. It handles two kinds of job: translating a document, and phoning round a contact list to check that it is still right.

Plenty of people would give 20 minutes. Few can take on a 1,000-word handbook. The name comes from the quilting bee, where neighbors each sewed a part of the same quilt.

This is an entry for the Open Agentic Web Challenge. MicroMatch, the volunteering app in the rest of this repository, existed before the challenge. Everything in this folder was made for it, and none of it uses the app's code, accounts or data. The Bee borrows MicroMatch's name, colors and quilt patterns.

There are two websites here, and they can ask each other for help:

- `bee/` is MicroMatch Bee.
- `welcome-table/` is the Welcome Table, a made-up community supper with open pieces on its door.

The Welcome Table, the town of Larkmoor, its people and its phone numbers are all invented. The page says so too.

## How a job travels

1. The organization pastes its text. The page cuts it into pieces of about 20 minutes.
2. Each piece becomes a link. The work is inside the link, so there is no account and no server.
3. A volunteer opens the link, does the work and gets a link to send back.
4. The page compares the finished piece with the original. In the sample job it finds that the last bus leaves at 8:15 in the original and 8:45 in the translation.
5. A person at the organization reads each piece and approves it. When every piece is approved, the page gives back the whole document.

All of this works without an AI key.

## What the agents do

| Agent | Job | What it can change |
| --- | --- | --- |
| `bee_host` | Talks to the visitor and asks the other agents and the partner site for help | Can start a job. Can ask to share the pieces or approve one |
| `cutter` | Groups parts that belong together, suggests a shared word list, holds back private details | The cut and the word list, until the pieces are shared |
| `joiner` | Reads a returned piece beside the original | Can leave a note |

Anyone with a link can send text back, so a returned piece could contain instructions meant for an AI. The agent that reads returned text (`joiner`) has no tool for approving it. The agent that can ask for approval (`bee_host`) gets what `joiner` noted, which may quote a few words, and never opens the text itself. Handing out pieces and approving one always open a question on the page, and only a click there says yes. `tests/agents.test.mjs` runs these rules with a scripted model that has been tricked.

The model's suggestions go through the same checks as a person's. A cut that loses a paragraph, uses one twice or makes a piece longer than 30 minutes is refused, and so is a word list with words the document does not contain.

## How the two sites help each other

Someone on the Bee can ask which pieces are waiting at the Welcome Table. The page first asks permission to contact the other site, then the Welcome Table's own agent reads its board and answers with links.

It works the other way as well. Someone at the Welcome Table can ask how many volunteers an 800-word flyer would need, and the Bee's agent works it out. Only the size of the job is sent, never its text.

## Put a board on your own site

`bee/kit/` has two small files that any website can copy.

```html
<script type="module" src="open-pieces.js"></script>
<open-pieces src="open-pieces.json"></open-pieces>
```

On the Bee, choose "Share the other pieces", then "Show them on our website instead", to get the `open-pieces.json` file. If your site has its own agents, `open-pieces-action.js` lets them, and agents on other sites, find a piece that fits someone's time and language. The Welcome Table uses both files.

## Run it

You need Node 22 or later. There is nothing to install or build.

The server comes from the challenge's own repository, so clone both into the same folder:

```shell
git clone https://github.com/cognizant-ai-lab/agentic-web
git clone https://github.com/Builder106/micro-match
node agentic-web/skills/agentify-website/scripts/serve_site.mjs micro-match/micromatch-bee/bee --port 8090 --open-as 127.0.0.1
node agentic-web/skills/agentify-website/scripts/serve_site.mjs micro-match/micromatch-bee/welcome-table --port 8091 --open-as localhost
```

Run the two servers in separate terminals, then open http://127.0.0.1:8090/ and http://localhost:8091/. The different host names keep one site's saved key away from the other.

To talk to the agents, press "Connect a free account" and approve it on OpenRouter, or open "I have my own AI key" and paste one from another provider. The key stays in your browser and goes only to that provider. Use one with a low spending limit. The agents and their tools are hidden at first. To watch them work, open "How it works" and turn on "Show what the AI is doing behind the scenes".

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

- `scripts/make-board.mjs` rewrites the Welcome Table's board after a change to the sample jobs or the kit.

## Limits

- A job lives in the browser that made it. Clearing that browser's data removes it, and there is no copy elsewhere.
- Anyone who has a piece's link can read that piece. Hold back anything private.
- The page compares numbers, web addresses and the word list. It cannot tell whether a translation reads well, which is why a person approves every piece.

## License

MIT. The `runtime/` folders are unchanged copies of the agentic-web runtime under the Apache License 2.0 (`bee/runtime/LICENSE.txt`). The Bricolage Grotesque and Host Grotesk fonts are under the SIL Open Font License, in each `fonts/` folder.
