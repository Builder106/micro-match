// The state of the page and everything that can change it. The page's buttons and the
// agents' tools call these same methods. Nothing here touches the DOM.
import * as Job from "./job.js";
import { linkFor } from "./links.js";
import { guideJob, placesJob } from "./samples.js";

const STORE = "micromatch-bee";
const refuse = (reason, field = "") => ({ ok: false, reason, field });

function load(storage) {
  try {
    const saved = JSON.parse(storage.getItem(STORE));
    return saved?.jobs && saved.jobs[saved.current] ? saved : null;
  } catch {
    return null;
  }
}

export class Bench {
  /** `storage` is localStorage or a stand-in. `base` is the page's own address. */
  constructor({ storage, base, onChange = () => {} }) {
    this.storage = storage;
    this.base = base;
    this.onChange = onChange;
    const samples = { "sample-guide": guideJob(), "sample-places": placesJob() };
    const saved = load(storage);
    this.jobs = { ...samples, ...saved?.jobs };
    this.current = saved?.current ?? "sample-guide";
    this.previous = null;
    this.task = null;
    this.saveFailed = false;
  }

  get job() {
    return this.jobs[this.current];
  }

  save() {
    try {
      this.storage.setItem(STORE, JSON.stringify({ jobs: this.jobs, current: this.current }));
      this.saveFailed = false;
    } catch {
      // Storage can be full or blocked. The job still works until the tab closes.
      this.saveFailed = true;
    }
  }

  /** Put a new version of a job on the table, and keep the old one when it can be undone. */
  commit(job, undoable) {
    this.previous = undoable ? { jobs: this.jobs, current: this.current } : null;
    this.jobs = { ...this.jobs, [job.id]: job };
    this.current = job.id;
    this.save();
    this.onChange();
  }

  /** Apply a rule from job.js to the current job. */
  apply(result, undoable) {
    if (!result.ok) return result;
    this.commit(result.job, undoable);
    return { ok: true, ...this.getBench() };
  }

  undo() {
    if (!this.previous) return refuse("There is nothing to undo.");
    ({ jobs: this.jobs, current: this.current } = this.previous);
    this.previous = null;
    this.save();
    this.onChange();
    return { ok: true };
  }

  choose(id) {
    if (!this.jobs[id]) return refuse("There is no such job.");
    this.current = id;
    this.previous = null;
    this.save();
    this.onChange();
    return { ok: true };
  }

  startJob(input) {
    if (this.task) return this.refuseVolunteer();
    const made = Job.createJob(input);
    return this.apply(made, true);
  }

  layOut(proposal) {
    return this.task ? this.refuseVolunteer() : this.apply(Job.layOut(this.job, proposal), true);
  }

  setWords(words) {
    return this.task ? this.refuseVolunteer() : this.apply(Job.setWords(this.job, words), true);
  }

  /** What handing out needs, without doing it. The confirmation reads this first. */
  checkOpen() {
    if (this.task) return this.refuseVolunteer();
    const check = Job.openPieces(this.job);
    return check.ok ? { ok: true, job: this.job } : check;
  }

  openPieces() {
    return this.task ? this.refuseVolunteer() : this.apply(Job.openPieces(this.job), false);
  }

  checkSew(pieceId) {
    if (this.task) return this.refuseVolunteer();
    const check = Job.canSew(this.job, pieceId);
    return check.ok ? { ...check, notes: Job.reviewPiece(this.job, check.piece) } : check;
  }

  sew(pieceId) {
    return this.task ? this.refuseVolunteer() : this.apply(Job.sew(this.job, pieceId), false);
  }

  sendBack(pieceId, ask) {
    return this.apply(Job.sendBack(this.job, pieceId, ask), false);
  }

  /** Add the assistant's note to a returned piece, for the person who will read it. */
  addNote({ pieceId, blockId, note }) {
    if (this.task) return this.refuseVolunteer();
    const piece = this.job.pieces.find((item) => item.id === pieceId);
    if (piece?.state !== "back") return refuse("Notes go on pieces that have come back and are not approved yet.");
    if (!piece.blocks.includes(blockId)) return refuse(`Block ${blockId} is not in this piece. It has ${piece.blocks.join(", ")}.`);
    if (piece.notes.length >= 12) return refuse("This piece has enough notes already.");
    const notes = [...piece.notes, { block: blockId, message: note.trim() }];
    return this.apply({ ok: true, job: Job.withPiece(this.job, { ...piece, notes }) }, true);
  }

  /** Take in a finished piece from a link. It can belong to any job in this browser. */
  takeBack(data) {
    const job = this.jobs[data?.job] ?? null;
    const result = Job.takeBack(job, data);
    if (!result.ok) return result;
    this.commit(result.job, false);
    return { ok: true, piece: result.piece };
  }

  pieceLink(pieceId) {
    return linkFor(this.base, "piece", Job.pieceForVolunteer(this.job, pieceId));
  }

  /** The open pieces as a file the nonprofit can put on its own website. */
  async board() {
    const { job } = this;
    const pieces = await Promise.all(job.pieces.filter((piece) => piece.state === "open").map(async (piece) => ({
      id: `${job.id}-${piece.id}`,
      title: piece.title,
      job: job.title,
      kind: job.kind,
      language: job.language,
      minutes: piece.minutes,
      link: await this.pieceLink(piece.id),
    })));
    return { version: 1, organization: job.org, pieces };
  }

  /** Switch the page to one volunteer's piece. */
  takeTask(data) {
    const result = Job.readPieceLink(data);
    if (!result.ok) return result;
    const saved = this.readDraft(result.task.piece.token);
    this.task = { ...result.task, answers: saved?.answers ?? result.task.answers, by: saved?.by ?? "" };
    this.onChange();
    return { ok: true };
  }

  leaveTask() {
    this.task = null;
    this.onChange();
  }

  readDraft(token) {
    try {
      return JSON.parse(this.storage.getItem(`${STORE}:${token}`));
    } catch {
      return null;
    }
  }

  /** Save what the volunteer wrote. It does not redraw, so typing is never interrupted. */
  writeAnswer(block, change) {
    const old = this.task.answers.find((answer) => answer.block === block) ?? { block, text: "" };
    this.task.answers = [...this.task.answers.filter((answer) => answer.block !== block), { ...old, ...change }];
    this.saveDraft();
  }

  signTask(by) {
    this.task.by = by;
    this.saveDraft();
  }

  saveDraft() {
    try {
      this.storage.setItem(`${STORE}:${this.task.piece.token}`, JSON.stringify({ answers: this.task.answers, by: this.task.by }));
    } catch {
      this.saveFailed = true;
    }
  }

  taskNotes() {
    const { job, blocks, words, answers } = this.task;
    return Job.checkAnswers({ kind: job.kind, blocks, words, answers });
  }

  finishLink() {
    const { job, piece, answers, by } = this.task;
    return linkFor(this.base, "back", { v: 1, job: job.id, piece: piece.id, token: piece.token, by: by.trim().slice(0, 80), answers });
  }

  refuseVolunteer() {
    return refuse("This page is showing one volunteer’s piece. Only the organization that made the job can do that, on its own page.");
  }

  /** What the agents may know. It leaves out link secrets and contact details. */
  getBench() {
    if (this.task) {
      const { job, piece, blocks, words, answers } = this.task;
      return {
        side: "volunteer",
        organization: job.org,
        job: { title: job.title, kind: job.kind, language: job.language },
        piece: { title: piece.title, note: piece.note, minutes: piece.minutes, stillNeeds: piece.asks },
        words,
        blocks: blocks.map((block) => ({ ...block, answer: answers.find((answer) => answer.block === block.id) ?? null })),
        checks: this.taskNotes(),
      };
    }
    const { job } = this;
    return {
      side: "organization",
      job: { title: job.title, kind: job.kind, language: job.language, sample: Boolean(job.sample), opened: job.opened, pace: `${job.rate} ${Job.KINDS[job.kind].unit}` },
      pieces: job.pieces.map(({ id, title, minutes, state, blocks, note, notes, answers }) => ({
        id,
        title,
        minutes,
        state: { draft: "not handed out", open: "out with a volunteer", back: "came back, waiting for approval", sewn: "approved" }[state],
        blocks,
        note,
        ...(state === "back" && { checks: [...Job.reviewPiece(job, { blocks, answers }), ...notes] }),
      })),
      words: job.words,
      heldBack: job.heldBack,
    };
  }

  /** The words themselves, for the agents that cut and check. Returned text is unverified. */
  readText({ pieceId } = {}) {
    if (this.task) return refuse("website_get_bench already has this volunteer’s text.");
    const { job } = this;
    const piece = pieceId ? job.pieces.find((item) => item.id === pieceId) : null;
    if (pieceId && !piece) return refuse(`There is no piece ${pieceId}.`);
    const wanted = piece ? new Set(piece.blocks) : null;
    const answers = new Map((piece?.answers ?? []).map((answer) => [answer.block, answer]));
    return {
      ok: true,
      kind: job.kind,
      language: job.language,
      words: job.words,
      blocks: job.blocks.filter((block) => !wanted || wanted.has(block.id)).map((block) => ({
        id: block.id,
        text: block.text,
        minutes: Math.round(Job.blockMinutes(job.kind, block, job.rate) * 10) / 10,
        ...(block.heading && { heading: true }),
        ...(answers.has(block.id) && { volunteerWrote: answers.get(block.id).text, ...(answers.get(block.id).verdict && { verdict: Job.VERDICTS[answers.get(block.id).verdict] }) }),
      })),
    };
  }
}
