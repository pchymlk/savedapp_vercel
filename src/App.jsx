import { useEffect, useState } from "react";

const KEY = "saved:v1", FREE = 20;
const COL = { Cafe: "#ffd24d", Restaurant: "#ff8ac0", "Street food": "#ffb36b", Dessert: "#f3a6ff", Bar: "#9bd8ff", Attraction: "#b9f3c0", Hotel: "#c9c6ff", Shopping: "#ffe29a", Other: "#e3e3e3" };
const EMO = { Cafe: "☕", Restaurant: "🍽️", "Street food": "🌮", Dessert: "🍰", Bar: "🍹", Attraction: "🏞️", Hotel: "🛏️", Shopping: "🛍️", Other: "📍" };

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const monthCount = (cards) => { const n = new Date(); return cards.filter((c) => { const d = new Date(c.at); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length; };
const cl = (v, n) => String(v || "").trim().slice(0, n);

// Shrinks a screenshot to max 1280px and returns a JPEG data URL
function shrink(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const i = new Image();
      i.onerror = rej;
      i.onload = () => {
        const s = Math.min(1, 1280 / Math.max(i.width, i.height)), c = document.createElement("canvas");
        c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.82));
      };
      i.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

function Card({ c, onDel }) {
  const q = encodeURIComponent([c.name, c.area, c.city].filter(Boolean).join(", "));
  return (
    <article className="card">
      <div className="hd">
        <span className="sticker" style={{ background: COL[c.category] || COL.Other }}>{EMO[c.category] || "📍"} {c.category}{c.demo ? " · demo" : ""}</span>
        <button className="x" aria-label={"Remove " + c.name} onClick={onDel}>✕</button>
      </div>
      <h3>{c.name}</h3>
      <p className="loc">{[c.area, c.city].filter(Boolean).join(" · ")}</p>
      {c.mustTry.length > 0 && <div className="must">{c.mustTry.map((m) => <span key={m}>⭐ {m}</span>)}</div>}
      {c.summary && <p>{c.summary}</p>}
      <div className="row">
        <a className="btn pri" href={"https://www.google.com/maps/search/?api=1&query=" + q} target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
        <a className="btn" href={"https://waze.com/ul?q=" + q + "&navigate=yes"} target="_blank" rel="noopener noreferrer">🚗 Waze</a>
      </div>
    </article>
  );
}

export default function App() {
  const [cards, setCards] = useState(load);
  const [tab, setTab] = useState("add");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [img, setImg] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch {} }, [cards]);

  const used = monthCount(cards);
  const add = (c) => setCards([{ id: crypto.randomUUID(), at: Date.now(), ...c }, ...cards]);
  const cats = ["All", ...new Set(cards.map((c) => c.category))];
  const s = q.toLowerCase();
  const list = cards.filter((c) => (cat === "All" || c.category === cat) && (!s || [c.name, c.area, c.city, c.category, c.summary, ...c.mustTry].join(" ").toLowerCase().includes(s)));

  async function pick(e) {
    const f = e.target.files[0];
    if (!f) return;
    try { setImg(await shrink(f)); setMsg(""); } catch { setMsg("Couldn’t read that image. Try another one."); }
  }

  async function extract() {
    const t = text.trim();
    if (!t && !img) return setMsg("Paste a caption or add a screenshot first.");
    if (used >= FREE) return setMsg("You’ve used your 20 free saves this month. Premium unlocks unlimited saves.");
    setBusy(true); setMsg("Reading your post… 👀");
    try {
      const r = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t, image: img }) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) {
        console.error("extract failed", r.status, d);
        return setMsg(r.status === 404 ? "AI endpoint not found. Open your deployed Vercel link, because npm run dev can’t run /api." : "AI error (" + r.status + "): " + String((d && (d.detail || d.error)) || "no details").slice(0, 160));
      }
      if (!d.found || !d.name) return setMsg(d.reason === "link_unreadable" ? "Couldn’t read that link (the post may be private or blocked). Paste the caption or upload a screenshot instead." : "Couldn’t spot a specific place. Try a clearer screenshot or the full caption.");
      add({ name: cl(d.name, 80), area: cl(d.area, 60), city: cl(d.city, 60), category: COL[d.category] ? d.category : "Other", mustTry: (Array.isArray(d.mustTry) ? d.mustTry : []).slice(0, 3).map((m) => cl(m, 40)).filter(Boolean), summary: cl(d.summary, 100) });
      setText(""); setImg(null); setMsg("Saved! 🎉"); setTab("saved");
    } catch { setMsg("Something went wrong. Try again."); } finally { setBusy(false); }
  }

  return (
    <div className="wrap">
      <div className="top"><h1 className="logo"><span>Saved!</span></h1><div className="pill">{used}/{FREE} free saves</div></div>
      <p className="sub">Save a post. Find the place. 📍</p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "add"} onClick={() => setTab("add")}>✨ Add</button>
        <button role="tab" aria-selected={tab === "saved"} onClick={() => setTab("saved")}>📌 Saved ({cards.length})</button>
      </div>

      {tab === "add" ? (
        <section className="card">
          <h2>Drop a post 👀</h2>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a TikTok or Instagram link, or the caption…" />
          {img && <img id="prev" src={img} alt="Screenshot preview" />}
          <div className="acts">
            <label className="btn file">📸 Upload screenshot<input type="file" accept="image/*" onChange={pick} /></label>
            {img && <button onClick={() => setImg(null)}>Remove photo</button>}
          </div>
          <div className="acts">
            <button className="pri" disabled={busy} onClick={extract}>Make my card ✨</button>
            <button onClick={() => { add({ name: "Cloud 9 Café", area: "Tanjung Aru", city: "Kota Kinabalu", category: "Cafe", mustTry: ["Pandan latte", "Gula Melaka croffle"], summary: "Sunset views and a dreamy pastel interior.", demo: true }); setTab("saved"); }}>Try a demo</button>
          </div>
          <p className="msg" aria-live="polite">{msg}</p>
          <p className="hint">Tip: a screenshot or the full caption works best. Links work for public posts. If one can’t be read, paste the caption or upload a screenshot.</p>
        </section>
      ) : (
        <section>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cafés, dishes, places…" aria-label="Search saved places" />
          <div className="chips">{cats.map((c) => <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
          {list.map((c) => <Card key={c.id} c={c} onDel={() => setCards(cards.filter((k) => k.id !== c.id))} />)}
          {cards.length === 0 && <p className="empty">Nothing saved yet 🫥<br />Add your first post!</p>}
          <div className="card prem"><h3>Saved! Premium ✨</h3><p>Unlimited saves, shared group lists and map view. Coming soon.</p></div>
        </section>
      )}
    </div>
  );
}