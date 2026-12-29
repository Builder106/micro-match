// Writes the sample organization's board from the sample jobs, and copies the kit there.
// Run it again when the samples or the Bee's address change:
//   node scripts/make-board.mjs https://the-bee.example/
import { copyFile, writeFile } from "node:fs/promises";
import { Bench } from "../bee/js/bench.js";

const base = process.argv[2] ?? "http://127.0.0.1:8090/";
const site = new URL("../welcome-table/", import.meta.url);
const bench = new Bench({ storage: { getItem: () => null, setItem() {} }, base });
const boards = [];
for (const id of Object.keys(bench.jobs)) {
  bench.choose(id);
  boards.push(await bench.board());
}
await writeFile(new URL("open-pieces.json", site), `${JSON.stringify({ version: 1, organization: boards[0].organization, pieces: boards.flatMap((board) => board.pieces) }, null, 2)}\n`);
for (const name of ["open-pieces.js", "open-pieces-action.js"]) {
  await copyFile(new URL(`../bee/kit/${name}`, import.meta.url), new URL(`js/${name}`, site));
}
await copyFile(new URL("../bee/js/assistant.js", import.meta.url), new URL("js/assistant.js", site));
await copyFile(new URL("../bee/assistant.css", import.meta.url), new URL("assistant.css", site));
