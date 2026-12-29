// Draws the bench and wires its controls. All state lives in Bench.
import { Bench } from "./bench.js";
import { KINDS, VERDICTS, findContacts, join, reviewPiece } from "./job.js";
import { readHash } from "./links.js";
import { patchImage } from "./quilt.js";
import { FRESH_GUIDE, SAMPLE_NOTE } from "./samples.js";

const $ = (selector) => document.querySelector(selector);

/** Build an element. Text always goes in as text, because links can come from anyone. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "style") for (const [name, to] of Object.entries(value)) node.style.setProperty(name, to);
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key in node && key !== "list") node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

const mailto = (to, subject, body) => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

const STATES = {
  draft: "Not shared yet",
  open: "With a volunteer",
  back: "Came back",
  sewn: "Approved",
};

class Page {
  constructor() {
    this.opened = null;
    this.bench = new Bench({ storage: window.localStorage, base: location.href, onChange: () => this.redraw() });
  }

  async start() {
    this.watchPointer();
    this.wireDialogs();
    this.wireForm();
    $("#undo").addEventListener("click", () => {
      this.opened = null;
      this.bench.undo();
      this.say("Undone.");
    });
    $("#job-list").addEventListener("change", (event) => {
      this.opened = null;
      this.bench.choose(event.target.value);
    });
    window.addEventListener("hashchange", () => this.followHash());
    this.draw();
    await this.followHash();
  }

  /** Links carry pieces. The address is cleaned afterwards, so a reload doesn't repeat it. */
  async followHash() {
    const found = await readHash(location.hash);
    if (!found) return;
    if (found.name === "piece") {
      const result = this.bench.takeTask(found.data);
      if (!result.ok) this.say(result.reason);
      else window.scrollTo({ top: 0 });
      return;
    }
    history.replaceState(null, "", location.pathname + location.search);
    this.bench.task = null;
    const result = this.bench.takeBack(found.data);
    this.opened = result.ok ? result.piece.id : null;
    this.draw();
    this.say(result.ok ? `“${result.piece.title}” is back${result.piece.by ? ` from ${result.piece.by}` : ""}. Read it below, then approve it.` : result.reason);
    if (result.ok) this.focusSheet();
  }

  say(text) {
    const notice = $("#notice");
    notice.textContent = text;
    notice.hidden = !text;
  }

  /** Leaving a field saves it, and that can happen halfway through a click. Drawing then would
   *  replace the button under the pointer, so it waits until the click is over. */
  watchPointer() {
    const release = () => setTimeout(() => {
      this.pressing = false;
      if (this.waiting) this.redraw();
    });
    window.addEventListener("pointerdown", () => {
      this.pressing = true;
    }, true);
    window.addEventListener("pointerup", release, true);
    window.addEventListener("pointercancel", release, true);
  }

  redraw() {
    this.waiting = Boolean(this.pressing);
    if (this.waiting) return;
    if (!document.startViewTransition) {
      this.draw();
      return;
    }
    document.startViewTransition(() => this.draw());
  }

  draw() {
    this.drawPage();
    document.dispatchEvent(new Event("page-drawn"));
  }

  drawPage() {
    const { task, job } = this.bench;
    document.body.dataset.side = task ? "volunteer" : "organization";
    $("#bench").hidden = Boolean(task);
    $("#volunteer").hidden = !task;
    $("#undo").hidden = Boolean(task) || !this.bench.previous;
    this.drawJobList(Boolean(task));
    if (task) {
      this.drawVolunteer();
      return;
    }
    if (!job.pieces.some((piece) => piece.id === this.opened)) this.opened = null;
    $("#quilt").dataset.open = String(Boolean(this.opened));
    this.drawJob(job);
    $("#patches").replaceChildren(...job.pieces.map((piece, index) => this.patch(job, piece, index)));
    this.drawSheet(job);
    this.drawWords(job);
  }

  drawJobList(hidden) {
    const jobs = Object.values(this.bench.jobs);
    $(".jobs").hidden = hidden;
    $("#job-list").replaceChildren(...jobs.map((job) => el("option", { value: job.id, selected: job.id === this.bench.current }, `${job.title}${job.sample ? " (example)" : ""}`)));
  }

  drawJob(job) {
    const count = (state) => job.pieces.filter((piece) => piece.state === state).length;
    const minutes = job.pieces.reduce((sum, piece) => sum + piece.minutes, 0);
    $("#job-title").textContent = job.title;
    const progress = job.opened
      ? `${count("sewn")} of ${plural(job.pieces.length, "piece")} approved. ${count("back") ? `${count("back")} came back for you to read.` : ""} ${count("open") ? `${count("open")} ${count("open") === 1 ? "is" : "are"} with volunteers.` : ""}`
      : `${plural(job.pieces.length, "piece")}, about ${minutes} minutes in all. Open one to change it, or share them all.`;
    $("#job-line").textContent = `${job.sample ? `${SAMPLE_NOTE} ` : ""}${progress}`;
    const actions = [];
    const next = job.pieces.find((piece) => piece.state === "back");
    if (next) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.toggle(next.id) }, `Read “${next.title}”`));
    if (!job.opened) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.confirmOpen() }, `Share ${plural(job.pieces.length, "piece")}`));
    if (job.opened && count("sewn") === job.pieces.length) actions.push(el("button", { type: "button", class: "patch-button", onclick: () => this.showJoined() }, "Get the finished work"));
    if (count("open")) actions.push(el("button", { type: "button", class: "plain", onclick: () => this.showBoard() }, "Share the other pieces"));
    $("#job-actions").replaceChildren(...actions);
  }

  patch(job, piece, index) {
    const notes = piece.state === "back" ? reviewPiece(job, piece).length + piece.notes.length : 0;
    const chalk = piece.state === "draft" || piece.state === "open";
    return el("li", { class: "patch", "data-state": piece.state, style: { "--minutes": piece.minutes, "--cloth": patchImage(index, chalk), "--turn": `${[-1.1, 0.8, -0.6, 1.2][index % 4]}deg`, "view-transition-name": `patch-${piece.id}` } },
      el("button", { type: "button", "aria-expanded": String(this.opened === piece.id), "aria-controls": "sheet", onclick: () => this.toggle(piece.id) },
        el("span", { class: "cloth", "aria-hidden": "true" }),
        el("span", { class: "label" },
          el("b", {}, piece.title),
          el("span", {}, `${plural(piece.minutes, "minute")}. ${STATES[piece.state]}${notes ? `. ${plural(notes, "thing")} to check` : piece.state === "back" ? ", ready to read" : ""}`))));
  }

  toggle(id) {
    this.opened = this.opened === id ? null : id;
    this.redraw();
    if (this.opened) this.focusSheet();
  }

  focusSheet() {
    requestAnimationFrame(() => $("#sheet").focus({ preventScroll: false }));
  }

  close() {
    const { opened } = this;
    this.opened = null;
    this.redraw();
    const index = this.bench.job.pieces.findIndex((piece) => piece.id === opened);
    requestAnimationFrame(() => $("#patches").children[index]?.querySelector("button").focus());
  }

  drawSheet(job) {
    const sheet = $("#sheet");
    const piece = job.pieces.find((item) => item.id === this.opened);
    sheet.hidden = !piece;
    if (!piece) {
      sheet.replaceChildren();
      return;
    }
    sheet.replaceChildren(
      el("div", { class: "sheet-head" },
        el("div", {}, el("h2", { id: "sheet-title" }, piece.title), el("p", {}, `${plural(piece.minutes, "minute")}. ${STATES[piece.state]}${piece.by ? `${piece.state === "back" ? " from" : ", done by"} ${piece.by}` : ""}.`)),
        el("button", { type: "button", class: "plain", onclick: () => this.close() }, "Close")),
      ...(piece.state === "draft" ? this.draftSheet(job, piece) : []),
      ...(piece.state === "open" ? this.openSheet(job, piece) : []),
      ...(piece.state === "back" ? this.backSheet(job, piece) : []),
      ...(piece.state === "sewn" ? [this.rows(job, piece, [])] : []),
    );
  }

  draftSheet(job, piece) {
    const save = () => this.report(this.bench.layOut({
      pieces: job.pieces.map((item) => (item.id === piece.id ? { ...item, title: title.value, note: note.value } : item)),
      heldBack: job.heldBack,
    }));
    const title = el("input", { value: piece.title, maxLength: 80, onchange: save });
    const note = el("textarea", { value: piece.note, maxLength: 300, rows: 2, onchange: save });
    return [
      el("div", { class: "pair" }, el("label", {}, "Name ", title), el("label", {}, "Anything they should know? ", note)),
      el("ul", { class: "rows" }, this.blocksOf(job, piece).map((block) => {
        const contacts = findContacts(block.text);
        return el("li", {},
          el("p", { class: "source" }, block.text),
          el("div", {},
            contacts.length && job.kind === "translate" ? el("p", { class: "note" }, `This part has contact details: ${contacts.join(", ")}. Are you happy for a volunteer to see them?`) : null,
            el("label", {}, "This part goes in ", this.mover(job, piece, block))));
      })),
    ];
  }

  /** A list of places a block can go: another piece, a new one, or back to the organization. */
  mover(job, piece, block) {
    const options = [
      ...job.pieces.map((item) => el("option", { value: item.id, selected: item.id === piece.id }, item.title)),
      el("option", { value: "new" }, "A new piece"),
      el("option", { value: "hold" }, "Keep it, I’ll do it myself"),
    ];
    return el("select", {
      onchange: (event) => {
        const to = event.target.value;
        const pieces = job.pieces.map((item) => ({ ...item, blocks: item.blocks.filter((id) => id !== block.id) }));
        const target = pieces.find((item) => item.id === to);
        if (target) target.blocks.push(block.id);
        if (to === "new") pieces.push({ title: block.text.slice(0, 40), blocks: [block.id], note: "" });
        const heldBack = to === "hold" ? [...job.heldBack, { block: block.id, reason: "Kept by the organization" }] : job.heldBack;
        const result = this.bench.layOut({ pieces: pieces.filter((item) => item.blocks.length), heldBack });
        this.report(result);
        if (!result.ok) event.target.value = piece.id;
      },
    }, options);
  }

  openSheet(job, piece) {
    return [
      piece.asks?.length ? el("p", {}, `You asked for: ${piece.asks[0]}`) : null,
      el("p", {}, "Send this to one volunteer. When they send theirs back, open it on this computer."),
      this.sendButtons(job, piece),
      this.rows(job, piece, []),
    ].filter(Boolean);
  }

  /** Ways to get one piece to a volunteer. The address itself is long, so it is never shown. */
  sendButtons(job, piece) {
    const visit = el("a", { class: "plain" }, "See what they’ll see");
    const email = el("a", { class: "plain" }, "Email it");
    let message = "";
    this.bench.pieceLink(piece.id).then((link) => {
      const work = job.kind === "translate" ? `put part of “${job.title}” into ${job.language}` : `phone a few places for “${job.title}”`;
      message = `Hi! Could you help ${job.org || "us"} ${work}? It takes about ${plural(piece.minutes, "minute")}. Open this to start:\n\n${link}`;
      visit.href = link;
      email.href = mailto("", `Could you spare ${piece.minutes} minutes?`, message);
    });
    return el("div", { class: "actions" }, this.copyButton(() => message, "Copy the message"), email, visit);
  }

  backSheet(job, piece) {
    const notes = [...reviewPiece(job, piece), ...piece.notes.map((note) => ({ ...note, message: `From the Bee: ${note.message}` }))];
    const ask = el("input", { maxLength: 400, placeholder: "The phone number ends in 7, not 1." });
    return [
      el("p", {}, notes.length ? `${plural(notes.length, "thing")} to check, marked in red below.` : "The numbers and addresses match. Please read it once yourself before you approve it."),
      this.rows(job, piece, notes),
      el("div", { class: "actions" }, el("button", { type: "button", class: "patch-button", onclick: () => this.confirmSew(piece.id) }, "Approve it")),
      el("form", { class: "ask", onsubmit: (event) => {
        event.preventDefault();
        const result = this.bench.sendBack(piece.id, ask.value);
        this.report(result);
        if (result.ok) this.say("Send them the new message below. The old link no longer works.");
      } }, el("label", {}, "Something to fix? Tell them what ", ask), el("button", { type: "submit", class: "plain" }, "Ask for a change")),
    ];
  }

  blocksOf(job, piece) {
    return job.blocks.filter((block) => piece.blocks.includes(block.id));
  }

  /** The original beside what came back, with the notes about each part. */
  rows(job, piece, notes) {
    const answers = new Map((piece.answers ?? []).map((answer) => [answer.block, answer]));
    return el("ul", { class: "rows" }, this.blocksOf(job, piece).map((block) => {
      const answer = answers.get(block.id);
      return el("li", {},
        el("p", { class: "source" }, block.text),
        el("div", {},
          answer?.verdict ? el("p", {}, el("b", {}, VERDICTS[answer.verdict])) : null,
          answer?.text ? el("p", { class: "answer" }, answer.text) : null,
          notes.filter((note) => note.block === block.id).map((note) => el("p", { class: "note" }, note.message))));
    }));
  }

  drawWords(job) {
    const section = $("#words");
    section.hidden = job.kind !== "translate" || Boolean(this.opened) || (job.opened && !job.words.length);
    const words = JSON.stringify([job.id, job.opened, job.words]);
    if (section.hidden || words === this.wordsShown) return;
    this.wordsShown = words;
    const body = job.opened
      ? el("dl", {}, job.words.map((entry) => el("div", {}, el("dt", {}, entry.term), el("dd", {}, entry.use))))
      : this.wordEditor(job);
    section.replaceChildren(el("h2", { id: "words-title" }, "Words to keep the same"), el("p", {}, job.opened ? "Each volunteer sees the ones in their piece." : "If a word should always be written one way, put it here and every volunteer will see it."), body);
  }

  wordEditor(job) {
    const list = el("div", { class: "word-rows" });
    const save = () => {
      const words = [...list.children].map((row) => [...row.querySelectorAll("input")].map((input) => input.value.trim()))
        .filter(([term, use]) => term || use).map(([term, use]) => ({ term, use }));
      if (words.some((entry) => !entry.term || !entry.use)) return;
      // The boxes already show these words, so they stay as they are and keep the cursor.
      this.wordsShown = JSON.stringify([job.id, job.opened, words]);
      this.report(this.bench.setWords(words));
    };
    // There is always an empty row below the one being filled, for the next word.
    const grow = (event) => {
      if (event.currentTarget === list.lastElementChild) list.append(row());
    };
    const row = (entry = { term: "", use: "" }) => el("div", { class: "word-row", onchange: save, oninput: grow },
      el("input", { value: entry.term, maxLength: 80, "aria-label": "Word in the document", placeholder: "In the document" }),
      el("input", { value: entry.use, maxLength: 80, "aria-label": `What to write in ${job.language}`, placeholder: `In ${job.language}` }));
    list.append(...job.words.map(row), row());
    return list;
  }

  // The volunteer's side

  drawVolunteer() {
    const { task } = this.bench;
    const { job, piece, blocks, words } = task;
    const how = job.kind === "translate"
      ? `Write each part in ${job.language}. Your work is saved as you go.`
      : "Phone each place, ask if the details are still right and mark what they say. Your work is saved as you go.";
    const name = el("input", { value: task.by, maxLength: 80, autocomplete: "name", oninput: (event) => this.bench.signTask(event.target.value) });
    this.taskRows = new Map();
    $("#volunteer").replaceChildren(
      el("section", { class: "task-head", style: { "--cloth": patchImage(Number(piece.id.slice(1)) - 1, false) } },
        el("div", {},
          el("h1", {}, piece.title),
          el("p", {}, `About ${plural(piece.minutes, "minute")} for ${job.org || "the person who sent you this"}. It is one piece of “${job.title}”.`),
          el("p", {}, how))),
      el("section", { class: "sheet" },
        piece.asks?.length ? el("p", { class: "note" }, `Still to do: ${piece.asks[0]}`) : null,
        piece.note ? el("p", { class: "from-org" }, piece.note) : null,
        words.length ? el("div", { class: "words" }, el("h2", {}, "Words to keep the same"), el("dl", {}, words.map((entry) => el("div", {}, el("dt", {}, entry.term), el("dd", {}, entry.use))))) : null,
        el("ul", { class: "rows" }, blocks.map((block) => this.taskRow(job, block))),
        el("form", { class: "finish", onsubmit: (event) => {
          event.preventDefault();
          this.finishTask();
        } },
        el("label", {}, "Your name, if you’d like to be thanked ", name),
        el("button", { type: "submit", class: "patch-button" }, "I’m finished"),
        el("p", { class: "error", id: "task-error", role: "alert", hidden: true })),
        el("div", { id: "task-done", tabIndex: -1 })),
      ...(job.sample ? [el("button", { type: "button", class: "plain", onclick: () => this.leaveTask() }, "Back to the organization’s page")] : []),
    );
    this.drawTaskNotes(false);
  }

  taskRow(job, block) {
    const answer = this.bench.task.answers.find((item) => item.block === block.id);
    const notes = el("div", { class: "notes" });
    this.taskRows.set(block.id, notes);
    const write = (change) => {
      this.bench.writeAnswer(block.id, change);
      this.drawTaskNotes(false);
    };
    const text = el("textarea", {
      value: answer?.text ?? "",
      rows: block.heading ? 1 : 3,
      "aria-label": job.kind === "translate" ? `In ${job.language}: ${block.text.slice(0, 60)}` : `What changed at ${block.text.slice(0, 60)}`,
      placeholder: job.kind === "translate" ? `In ${job.language}` : "What changed, if anything",
      oninput: (event) => write({ text: event.target.value }),
    });
    const verdicts = job.kind === "check"
      ? el("fieldset", { class: "verdicts" }, el("legend", { class: "hidden" }, "What did you find?"), Object.entries(VERDICTS).map(([value, label]) => el("label", {}, el("input", { type: "radio", name: `verdict-${block.id}`, value, checked: answer?.verdict === value, onchange: () => write({ verdict: value }) }), ` ${label}`)))
      : null;
    return el("li", {}, el("p", { class: "source" }, block.text), el("div", {}, verdicts, text, notes));
  }

  /** Show what the checks notice. Empty parts are only named once the volunteer tries to finish. */
  drawTaskNotes(finishing) {
    const notes = this.bench.taskNotes();
    const started = new Set(this.bench.task.answers.filter((answer) => answer.text || answer.verdict).map((answer) => answer.block));
    for (const [block, node] of this.taskRows) {
      const messages = notes.filter((note) => note.block === block && (finishing || started.has(block)));
      node.replaceChildren(...messages.map((note) => el("p", { class: "note" }, note.message)));
    }
    return notes;
  }

  async finishTask() {
    this.drawTaskNotes(true);
    const { task } = this.bench;
    const answered = new Set(task.answers.filter((answer) => (task.job.kind === "check" ? answer.verdict : answer.text.trim())).map((answer) => answer.block));
    const gaps = task.blocks.filter((block) => !answered.has(block.id)).length;
    const error = $("#task-error");
    error.hidden = !gaps;
    if (gaps) {
      error.textContent = `${plural(gaps, "part")} still empty. The rest is saved.`;
      return;
    }
    const link = await this.bench.finishLink();
    const to = task.job.replyTo;
    const message = `Here is “${task.piece.title}”, finished${task.by.trim() ? ` by ${task.by.trim()}` : ""}. Open this on the computer where you started the job:\n\n${link}`;
    const byEmail = to.includes("@");
    $("#task-done").replaceChildren(
      el("h2", {}, "Thank you! Now send it back."),
      el("p", {}, byEmail ? `Email it to ${to}, or copy the message and send it another way.` : `Copy this message and send it to ${to || "the person who asked you"}.`),
      el("div", { class: "actions" },
        ...(byEmail ? [el("a", { class: "patch-button", href: mailto(to, `Finished: ${task.piece.title}`, message) }, "Email it back")] : []),
        this.copyButton(() => message, "Copy the message", byEmail ? "plain" : "patch-button"),
        ...(task.job.sample ? [el("a", { class: "plain", href: link, id: "bring-back" }, "See it arrive")] : [])));
    $("#task-done").focus();
  }

  leaveTask() {
    history.replaceState(null, "", location.pathname + location.search);
    this.bench.leaveTask();
  }

  // Dialogs

  wireDialogs() {
    for (const button of document.querySelectorAll("[data-open]")) {
      button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal());
    }
    for (const button of document.querySelectorAll("[data-close]")) {
      button.addEventListener("click", () => button.closest("dialog").close());
    }
  }

  wireForm() {
    const form = $("#job-form");
    const { elements } = form;
    const showKind = () => {
      const kind = KINDS[elements.kind.value];
      const translate = elements.kind.value === "translate";
      form.querySelector("[data-for=translate]").hidden = !translate;
      $("#text-label").firstChild.data = translate ? "Paste the text here " : "Paste the list here, one place on each line ";
      $("#rate-unit").textContent = kind.unit;
      elements.rate.value = kind.rate;
      elements.rate.min = kind.minRate;
      elements.rate.max = kind.maxRate;
    };
    for (const radio of elements.kind) radio.addEventListener("change", showKind);
    showKind();
    $("#use-sample").addEventListener("click", () => {
      elements.kind.value = "translate";
      showKind();
      for (const [name, value] of Object.entries(FRESH_GUIDE)) if (name !== "kind") elements[name].value = value;
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.opened = null;
      const result = this.bench.startJob(Object.fromEntries(new FormData(form)));
      const error = $("#form-error");
      error.hidden = result.ok;
      if (!result.ok) {
        error.textContent = result.reason;
        elements[result.field]?.focus?.();
        return;
      }
      form.reset();
      showKind();
      $("#new-job").close();
      this.say("Your job is split up. Look through the pieces, then share them.");
    });
  }

  /** Ask before something that can't be undone. The assistant's tools get the same question. */
  ask({ title, sentence, details = {}, confirm, decline }) {
    return new Promise((resolve) => {
      const heading = el("h2", { id: "ask-title", tabIndex: -1, autofocus: true }, title);
      const dialog = el("dialog", { class: "ask-dialog", "aria-labelledby": "ask-title", onclose: () => {
        dialog.remove();
        resolve(dialog.returnValue === "confirm");
      } },
      heading,
      el("p", {}, sentence),
      el("dl", {}, Object.entries(details).map(([term, value]) => el("div", {}, el("dt", {}, term), el("dd", {}, value)))),
      el("div", { class: "actions" },
        el("button", { type: "button", class: "patch-button", onclick: () => dialog.close("confirm") }, confirm),
        el("button", { type: "button", class: "plain", onclick: () => dialog.close("decline") }, decline)));
      document.body.append(dialog);
      dialog.showModal();
    });
  }

  askOpen() {
    const { job } = this.bench;
    return this.ask({
      title: `Share ${plural(job.pieces.length, "piece")}?`,
      sentence: "You’ll get a message to send for each piece. Nothing goes out until you send one. After this you can’t change how the job is split.",
      details: {
        Job: job.title,
        Pieces: job.pieces.map((piece) => `${piece.title} (${piece.minutes} min)`).join(", "),
        ...(job.heldBack.length && { "Kept for you to do": plural(job.heldBack.length, "part") }),
      },
      confirm: "Yes, share them",
      decline: "Keep changing them",
    });
  }

  askSew(check) {
    const { piece, notes } = check;
    const open = notes.length + piece.notes.length;
    return this.ask({
      title: `Approve “${piece.title}”?`,
      sentence: "This says you have read it and it’s right.",
      details: { "Done by": piece.by || "Someone who left no name", "Still to check": open ? [...notes, ...piece.notes].map((note) => note.message).join(" ") : "None" },
      confirm: "Yes, approve it",
      decline: "Not yet",
    });
  }

  async confirmOpen() {
    const check = this.bench.checkOpen();
    if (!check.ok) this.report(check);
    else if (await this.askOpen()) this.report(this.bench.openPieces());
  }

  async confirmSew(pieceId) {
    const check = this.bench.checkSew(pieceId);
    if (!check.ok) {
      this.report(check);
      return;
    }
    if (!(await this.askSew(check))) return;
    const result = this.bench.sew(pieceId);
    this.report(result);
    if (result.ok) this.say(`“${check.piece.title}” is approved.`);
  }

  showJoined() {
    const { job } = this.bench;
    const result = join(job);
    if (!result.ok) {
      this.report(result);
      return;
    }
    const thanks = result.people.length ? `Done by ${new Intl.ListFormat("en").format(result.people)}.` : "";
    this.showText(job.title, `All done. ${thanks}`, result.text, `${job.title}.txt`, "text/plain");
  }

  /** Every piece that still needs someone, each with its own message to send. */
  async showBoard() {
    const { job } = this.bench;
    const file = new Blob([JSON.stringify(await this.bench.board(), null, 2)], { type: "application/json" });
    const dialog = el("dialog", { "aria-labelledby": "share-title", onclose: () => dialog.remove() },
      el("h2", { id: "share-title" }, "Share the other pieces"),
      el("p", {}, "Send each one to a different person."),
      el("ul", { class: "share" }, job.pieces.filter((piece) => piece.state === "open").map((piece) => el("li", {},
        el("p", {}, el("b", {}, piece.title), ` ${plural(piece.minutes, "minute")}`),
        this.sendButtons(job, piece)))),
      el("details", {}, el("summary", {}, "Show them on our website instead"),
        el("p", {}, "Give this file to whoever looks after your website. Visitors can then pick a piece there."),
        el("div", { class: "actions" },
          el("a", { class: "plain", href: URL.createObjectURL(file), download: "open-pieces.json" }, "Save the file"),
          el("a", { class: "plain", href: "kit/index.html" }, "Instructions for them"))),
      el("button", { type: "button", class: "plain", onclick: () => dialog.close() }, "Close"));
    document.body.append(dialog);
    dialog.showModal();
  }

  showText(title, sentence, text, name, type) {
    const dialog = el("dialog", { "aria-labelledby": "text-title", onclose: () => dialog.remove() },
      el("h2", { id: "text-title" }, title),
      el("p", {}, sentence),
      el("textarea", { readOnly: true, rows: 14, value: text, "aria-label": title }),
      el("div", { class: "actions" },
        this.copyButton(() => text, "Copy it"),
        el("a", { class: "plain", href: URL.createObjectURL(new Blob([text], { type })), download: name }, "Save as a file"),
        el("button", { type: "button", class: "plain", onclick: () => dialog.close() }, "Close")));
    document.body.append(dialog);
    dialog.showModal();
  }

  copyButton(read, label, look = "patch-button") {
    const button = el("button", { type: "button", class: look, onclick: async () => {
      try {
        await navigator.clipboard.writeText(read());
        button.textContent = "Copied. Now paste it to them";
        setTimeout(() => {
          button.textContent = label;
        }, 3500);
      } catch {
        // Some browsers refuse to copy. Show the message, so it can be copied by hand.
        const text = el("textarea", { readOnly: true, value: read(), rows: 4, "aria-label": "Message to copy" });
        button.replaceWith(text);
        text.select();
      }
    } }, label);
    return button;
  }

  report(result) {
    this.say(result.ok ? "" : result.reason);
  }
}

/** The page object that site-actions.js and site.js share. */
export const App = { page: new Page() };
await App.page.start();
