// Writes the open pieces shown on the kit's page from the example job.
// Run it again when the example or the Bee's address changes:
//   node scripts/make-board.mjs https://the-bee.example/
import { writeFile } from "node:fs/promises";
import { Bench } from "../bee/js/bench.js";

const base = process.argv[2] ?? "http://127.0.0.1:8090/";
const bench = new Bench({ storage: { getItem: () => null, setItem() {} }, base });
await writeFile(new URL("../bee/kit/open-pieces.json", import.meta.url), `${JSON.stringify(await bench.board(), null, 2)}\n`);
