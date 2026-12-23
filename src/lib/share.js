const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function makeLink(name, cards) {
  // Private fields stay with you
  const clean = cards.map(({ id, at, note, fav, been, demo, folder, ...c }) => c);
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify({ name, cards: clean })), new CompressionStream("deflate-raw"));
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return window.location.origin + "/#share=" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function readLink(hash) {
  const s = atob(hash.slice("#share=".length).replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = await pipe(Uint8Array.from(s, (ch) => ch.charCodeAt(0)), new DecompressionStream("deflate-raw"));
  return JSON.parse(new TextDecoder().decode(bytes));
}

export function downloadCsv(name, cards) {
  const cols = ["name", "category", "folder", "city", "address", "summary", "keyPoints", "ingredients", "steps", "note", "sourceUrl"];
  const cell = (v) => {
    let t = Array.isArray(v) ? v.join(" | ") : String(v || "");
    if (/^[=+\-@]/.test(t)) t = "'" + t; // stops spreadsheet formulas
    return '"' + t.replace(/"/g, '""') + '"';
  };
  const csv = [cols.join(","), ...cards.map((c) => cols.map((k) => cell(c[k])).join(","))].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv" }));
  a.download = name + ".csv";
  a.click();
  URL.revokeObjectURL(a.href);
}