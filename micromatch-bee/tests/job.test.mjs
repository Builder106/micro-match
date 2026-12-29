import assert from "node:assert/strict";
import test from "node:test";
import * as Job from "../bee/js/job.js";
import { linkFor, readHash, unpack } from "../bee/js/links.js";
import { FRESH_GUIDE, guideJob } from "../bee/js/samples.js";

const make = (input = {}) => {
  const made = Job.createJob({ title: "Flyer", kind: "translate", language: "Spanish", text: "Hello\n\nOne two three four five six seven eight.\n\nCome at 5:30 to see example.org today.", ...input });
  assert.equal(made.ok, true, made.reason);
  return made.job;
};
const words = (count) => Array.from({ length: count }, (_, i) => `word${"abcdefghij"[i % 10]}`).join(" ");
const back = (job, piece, answers, extra = {}) => ({ v: 1, job: job.id, piece, token: job.pieces.find((item) => item.id === piece).token, by: "Ana", answers, ...extra });

test("a job needs a name, a language and text", () => {
  assert.equal(Job.createJob({ kind: "translate", title: "", language: "Spanish", text: "Hi" }).field, "title");
  assert.equal(Job.createJob({ kind: "translate", title: "A", text: "Hi" }).field, "language");
  assert.equal(Job.createJob({ kind: "check", title: "A", text: " \n " }).field, "text");
  assert.equal(Job.createJob({ kind: "dance", title: "A", text: "Hi" }).field, "kind");
  assert.equal(Job.createJob({ kind: "check", title: "A", text: "x".repeat(Job.MAX_TEXT + 1) }).field, "text");
  assert.equal(Job.createJob({ kind: "check", title: "A", text: "x", rate: 99 }).field, "rate");
});

test("a list has one entry per line, or per paragraph when entries span lines", () => {
  assert.deepEqual(Job.toBlocks("check", "one\ntwo\r\nthree", 4).map((block) => block.text), ["one", "two", "three"]);
  assert.deepEqual(Job.toBlocks("check", "one\n1 Road\n\ntwo\n2 Road", 4).map((block) => block.text), ["one\n1 Road", "two\n2 Road"]);
});

test("the plain cut uses every block once, keeps headings with their text and stays under 30 minutes", () => {
  for (const sizes of [[40], [100, 100, 100], [239, 30, 230, 10], [5, 5, 5], [600, 20, 80]]) {
    const text = sizes.map((size, i) => `Part ${"abcdefgh"[i]}\n\n${Array.from({ length: Math.ceil(size / 20) }, () => `${words(20)}.`).join(" ")}`).join("\n\n");
    const job = make({ text });
    assert.deepEqual(job.pieces.flatMap((piece) => piece.blocks), job.blocks.map((block) => block.id));
    for (const piece of job.pieces) {
      assert.ok(piece.minutes <= Job.MAX_MINUTES, `${piece.minutes} minutes`);
      const last = job.blocks.find((block) => block.id === piece.blocks.at(-1));
      assert.ok(!last.heading, "a heading ends a piece");
    }
  }
});

test("a proposed layout is refused when a block is missing, doubled, unknown or a piece is too long", () => {
  const job = make({ text: `${words(200)}.\n\n${words(200)}.` });
  const piece = (blocks) => ({ title: "T", blocks, note: "" });
  assert.match(Job.layOut(job, { pieces: [piece(["b1"])] }).reason, /b2/);
  assert.match(Job.layOut(job, { pieces: [piece(["b1", "b2"]), piece(["b1"])] }).reason, /twice/);
  assert.match(Job.layOut(job, { pieces: [piece(["b9"])] }).reason, /no block b9/);
  assert.match(Job.layOut(job, { pieces: [piece(["b1", "b2"])] }).reason, /over 30 minutes/);
  assert.match(Job.layOut(job, { pieces: [], heldBack: [{ block: "b1", reason: "x" }, { block: "b2", reason: "x" }] }).reason, /nothing to share/);
  const good = Job.layOut(job, { pieces: [piece(["b2"])], heldBack: [{ block: "b1", reason: "Has a home address" }] });
  assert.equal(good.ok, true);
  assert.equal(good.job.pieces[0].minutes, 25);
});

test("the word list only takes words the document uses", () => {
  const job = make({ text: "Our supper is free." });
  assert.equal(Job.setWords(job, [{ term: "supper", use: "cena" }]).ok, true);
  assert.match(Job.setWords(job, [{ term: "sup", use: "x" }]).reason, /not in the document/);
  assert.match(Job.setWords(job, [{ term: "supper", use: "a" }, { term: "Supper", use: "b" }]).reason, /twice/);
  assert.equal(Job.setWords(make({ kind: "check", text: "a" }), []).ok, false);
});

test("open pieces can't be cut again, and each has its own secret", () => {
  const job = Job.openPieces(make({ text: `${words(200)}.\n\n${words(200)}.` })).job;
  assert.equal(new Set(job.pieces.map((piece) => piece.token)).size, job.pieces.length);
  assert.equal(Job.openPieces(job).ok, false);
  assert.equal(Job.layOut(job, { pieces: [] }).ok, false);
  assert.equal(Job.setWords(job, []).ok, false);
});

test("a volunteer's link holds only their piece and survives the round trip", async () => {
  const job = guideJob();
  const link = await linkFor("https://bee.example/index.html", "piece", Job.pieceForVolunteer(job, "p3"));
  assert.ok(link.length < 4000, `${link.length} characters`);
  const { name, data } = await readHash(new URL(link).hash);
  assert.equal(name, "piece");
  const { task } = Job.readPieceLink(data);
  assert.deepEqual(task.blocks.map((block) => block.id), ["b3", "b4"]);
  assert.deepEqual(task.words.map((entry) => entry.term), ["carbon monoxide", "generator", "medical devices"]);
  assert.ok(!JSON.stringify(data).includes("example-guide-p4"));
});

test("damaged, foreign and oversized links are refused", async () => {
  assert.equal(await unpack("not*valid"), null);
  assert.equal(await unpack("AAAA"), null);
  assert.equal(await unpack("A".repeat(60001)), null);
  assert.equal(await readHash("#p3"), null);
  const huge = new URL(await linkFor("https://bee.example/", "piece", { text: "a".repeat(300000) })).hash;
  assert.deepEqual(await readHash(huge), { name: "piece", data: null });
  assert.equal(Job.readPieceLink(null).ok, false);
  assert.equal(Job.readPieceLink({ v: 1, job: { kind: "translate" } }).ok, false);
});

test("a finished piece needs the right job and secret, and foreign blocks are dropped", () => {
  const job = guideJob();
  const answers = [{ block: "b3", text: "Consejos para apagón" }, { block: "b1", text: "Not theirs" }];
  assert.match(Job.takeBack(job, back(job, "p3", answers, { token: "guess" })).reason, /older link/);
  assert.match(Job.takeBack(job, back(job, "p3", answers, { job: "other" })).reason, /another job/);
  assert.match(Job.takeBack(null, back(job, "p3", answers)).reason, /another job/);
  assert.match(Job.takeBack(job, back(job, "p1", answers)).reason, /already approved/);
  const taken = Job.takeBack(job, back(job, "p3", answers));
  assert.deepEqual(taken.piece.answers.map((answer) => answer.block), ["b3"]);
  assert.match(Job.sew(taken.job, "p3").reason, /1 of 2 parts/);
});

test("the checks catch a changed time, a missing address, an ignored word and copied text", () => {
  const block = { id: "b1", text: "Come at 5:30 to the supper, or see example.org for the full list of dates." };
  const check = (text) => Job.checkAnswers({ kind: "translate", blocks: [block], words: [{ term: "supper", use: "cena" }], answers: [{ block: "b1", text }] }).map((note) => note.message);
  assert.deepEqual(check("Ven a las 5:30 a la cena, o mira example.org para ver todas las fechas."), []);
  assert.match(check("Ven a las 5:45 a la cena, o mira example.org para ver todas las fechas.").join(), /says 5:30.*says 5:45/);
  assert.match(check("Ven a las 5:30 a la cena, o mira la web para ver todas las fechas.").join(), /example\.org/);
  assert.match(check("Ven a las 5:30 a comer, o mira example.org para ver todas las fechas.").join(), /cena/);
  assert.deepEqual(check(block.text), ["This is still the original text."]);
  assert.deepEqual(check(""), ["Not translated yet."]);
});

test("the example's one changed number is the only thing the checks find", () => {
  const job = guideJob();
  assert.deepEqual(job.pieces.map((piece) => piece.state), ["sewn", "back", "open", "open", "back", "open"]);
  const notes = job.pieces.filter((piece) => piece.answers).flatMap((piece) => Job.reviewPiece(job, piece));
  assert.deepEqual(notes.map((note) => note.block), ["b14"]);
  assert.equal(notes[0].message, "The original says 48. This says 72.");
  for (const piece of job.pieces) assert.ok(piece.minutes >= 8 && piece.minutes <= 30, `${piece.title}: ${piece.minutes}`);
  assert.equal(Job.createJob(FRESH_GUIDE).ok, true);
});

test("a piece sent back gets a new secret, so its old link stops working", () => {
  const job = guideJob();
  const old = job.pieces[1].token;
  const again = Job.sendBack(job, "p2", "Check the freezer.").job;
  assert.notEqual(again.pieces[1].token, old);
  assert.equal(Job.takeBack(again, back(job, "p2", [{ block: "b14", text: "x" }])).ok, false);
  assert.deepEqual(Job.pieceForVolunteer(again, "p2").answers.length, 4);
  assert.deepEqual(Job.pieceForVolunteer(again, "p2").piece.asks, ["Check the freezer."]);
});

test("joining waits for every piece, keeps the original order and names who helped", () => {
  let job = Job.layOut(make({ kind: "check", language: "", text: "A place\nB place\nC place" }), { pieces: [{ title: "Two", blocks: ["b3", "b1"] }], heldBack: [{ block: "b2", reason: "Private number" }] }).job;
  job = Job.openPieces(job).job;
  assert.equal(Job.join(job).ok, false);
  job = Job.takeBack(job, back(job, "p1", [{ block: "b3", verdict: "changed", text: "Now opens at 9" }, { block: "b1", verdict: "right" }])).job;
  job = Job.sew(job, "p1").job;
  assert.deepEqual(Job.join(job), { ok: true, text: "A place\n\n[Yours to finish] B place\n\nC place\n  Something changed: Now opens at 9", people: ["Ana"] });
});

test("an entry marked as changed has to say what changed", () => {
  const input = { kind: "check", blocks: [{ id: "b1", text: "A" }], words: [] };
  assert.equal(Job.checkAnswers({ ...input, answers: [{ block: "b1", verdict: "changed", text: "" }] })[0].message, "Say what changed.");
  assert.equal(Job.checkAnswers({ ...input, answers: [{ block: "b1", verdict: "closed", text: "" }] }).length, 0);
});

test("an estimate needs only a size", () => {
  assert.deepEqual(Job.estimate({ kind: "check", size: 20 }), { ok: true, pieces: 4, minutesEach: 20, totalMinutes: 80, pace: "4 minutes for each call" });
  assert.equal(Job.estimate({ kind: "translate", size: 450 }).pieces, 3);
  assert.equal(Job.estimate({ kind: "translate", size: 1 }).pieces, 1);
});

test("a contact list's pieces are named by position, not by someone's number", () => {
  const job = make({ kind: "check", language: "", text: Array.from({ length: 10 }, (_, i) => `555-010${i}`).join("\n") });
  assert.deepEqual(job.pieces.map((piece) => piece.title), ["Entries 1 to 5", "Entries 6 to 10"]);
});
