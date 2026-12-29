// A piece of work travels as a link. The data sits after the "#", which browsers never
// send to a server, so the text is seen only by the people who have the link.

const MAX_PACKED = 60000;
const MAX_UNPACKED = 200000;

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}

export async function pack(data) {
  const stream = new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return toBase64Url(new Uint8Array(await new Response(stream).arrayBuffer()));
}

/** Read packed data, or return null when it is damaged, too big or not ours. */
export async function unpack(text) {
  if (!text || text.length > MAX_PACKED) return null;
  try {
    const reader = new Blob([fromBase64Url(text)]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      // A tiny link can unpack to something huge. Stop early.
      if (size > MAX_UNPACKED) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(await new Blob(chunks).text());
  } catch {
    return null;
  }
}

/** Build a link for a volunteer ("piece") or back to the nonprofit ("back"). */
export async function linkFor(base, name, data) {
  return `${new URL("./", base).href}#${name}=${await pack(data)}`;
}

/** What the address asks for: a piece to do, a finished piece, or nothing. */
export async function readHash(hash) {
  const [, name, packed] = /^#(piece|back)=([\w-]+)$/.exec(hash) || [];
  return name ? { name, data: await unpack(packed) } : null;
}
