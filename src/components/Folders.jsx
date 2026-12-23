import { useEffect, useState } from "react";

const ICONS = ["📁", "📚", "🍳", "☕", "✈️", "🛍️", "💪", "💡", "❤️", "⭐", "🎬", "🎵"];
const COLOURS = ["#d4f08a", "#ffd24d", "#ff8ac0", "#9bd8ff", "#c9c6ff", "#ffb36b"];
const field = { width: "100%", font: "inherit", border: "2px solid var(--line)", borderRadius: 14, padding: 12, background: "var(--bg)", color: "var(--ink)", margin: "8px 0" };
const row = { display: "flex", gap: 6, flexWrap: "wrap", margin: "8px 0" };
const blank = { old: null, name: "", icon: "📁", colour: COLOURS[0] };

export default function Folders({ names, cards, storageKey, onOpen, onAdd, onRename, onDelete }) {
  const [look, setLook] = useState({});
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    try { setLook(JSON.parse(localStorage.getItem(storageKey) || "{}")); } catch { setLook({}); }
  }, [storageKey]);

  const keep = (next) => { setLook(next); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {} };
  const open = (values) => { setForm(values); setError(""); };

  function submit(e) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return setError("Give your folder a name.");
    if (name !== form.old && names.includes(name)) return setError("You already have a folder with that name.");
    const next = { ...look };
    if (form.old) delete next[form.old];
    next[name] = { icon: form.icon, colour: form.colour };
    keep(next);
    if (!form.old) onAdd(name);
    else if (name !== form.old) onRename(form.old, name);
    setForm(null);
  }

  function remove() {
    const next = { ...look };
    delete next[form.old];
    keep(next);
    onDelete(form.old);
    setForm(null);
  }

  return (
    <section>
      {form ? (
        <form className="card" onSubmit={submit}>
          <h3>{form.old ? "Edit folder" : "New folder"}</h3>
          <input style={field} autoFocus maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Folder name" aria-label="Folder name" />
          <div style={row}>{ICONS.map((i) => <button type="button" key={i} aria-pressed={form.icon === i} style={{ padding: "6px 10px", background: form.icon === i ? form.colour : undefined }} onClick={() => setForm({ ...form, icon: i })}>{i}</button>)}</div>
          <div style={row}>{COLOURS.map((c) => <button type="button" key={c} aria-label={"Colour " + c} aria-pressed={form.colour === c} style={{ width: 40, height: 40, background: c, color: "#1c2e1c", padding: 0 }} onClick={() => setForm({ ...form, colour: c })}>{form.colour === c ? "✓" : ""}</button>)}</div>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <div style={row}>
            <button className="pri" type="submit">Save folder</button>
            <button type="button" onClick={() => setForm(null)}>Cancel</button>
            {form.old && <button type="button" onClick={remove}>Delete (keeps cards)</button>}
          </div>
        </form>
      ) : (
        <button className="pri" style={{ marginBottom: 16 }} onClick={() => open(blank)}>+ New folder</button>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        {names.map((n) => {
          const { icon, colour } = look[n] || blank;
          return (
            <div key={n} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <button style={{ background: colour, color: "#1c2e1c", padding: "18px 8px", overflowWrap: "anywhere" }} onClick={() => onOpen(n)}>
                <span style={{ display: "block", fontSize: 32 }}>{icon}</span>{n}
                <small style={{ display: "block" }}>{cards.filter((c) => c.folder === n).length} saved</small>
              </button>
              <button style={{ padding: 6, fontSize: 13 }} onClick={() => open({ old: n, name: n, icon, colour })}>✏️ Edit</button>
            </div>
          );
        })}
      </div>
      {!names.length && <p className="empty">No folders yet. Make your first one.</p>}
    </section>
  );
}