// Decides whether the agents may do the two things that can't be undone.

/** What the page asks, and what stops it before it asks. */
const QUESTIONS = {
  open_pieces: (page) => ({ check: page.bench.checkOpen(), ask: () => page.askOpen() }),
  sew_piece: (page, args) => {
    const check = page.bench.checkSew(args.pieceId);
    return { check, ask: () => page.askSew(check) };
  },
};

/**
 * Decide whether the agents may do something that can't be undone. An agent asking is not
 * a person agreeing, so this always ends at a question on the page.
 */
export async function review(items, { page, origin, fallback }) {
  const isOurs = (item) => item.origin === origin && Object.hasOwn(QUESTIONS, item.action);
  if (items.length > 1 && items.some(isOurs)) throw new Error("Nothing ran. Handing out pieces or approving one has to be asked on its own.");
  // A partner's tool can share a name with one of ours. It gets the runtime's question,
  // which names the partner.
  if (!isOurs(items[0])) return fallback(items);
  const { check, ask } = QUESTIONS[items[0].action](page, items[0].arguments);
  if (!check.ok) throw new Error(check.reason);
  return ask();
}
