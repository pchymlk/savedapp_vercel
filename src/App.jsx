import { useEffect, useState } from "react";

const KEY = "saved:v1", FREE = 20;
const COL = { Cafe: "#ffd24d", Restaurant: "#ff8ac0", "Street food": "#ffb36b", Dessert: "#f3a6ff", Bar: "#9bd8ff", Attraction: "#b9f3c0", Hotel: "#c9c6ff", Shopping: "#ffe29a", Study: "#b7e4ff", Recipe: "#ffcf9e", Travel: "#c8f7dc", Fashion: "#ffc2e2", Fitness: "#d6ffa8", Idea: "#fff0a6", Other: "#e3e3e3" };
const EMO = { Cafe: "☕", Restaurant: "🍽️", "Street food": "🌮", Dessert: "🍰", Bar: "🍹", Attraction: "🏞️", Hotel: "🛏️", Shopping: "🛍️", Study: "📚", Recipe: "🍳", Travel: "✈️", Fashion: "👗", Fitness: "💪", Idea: "💡", Other: "📍" };

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const monthCount = (cards) => { const n = new Date(); return cards.filter((c) => { const d = new Date(c.at); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length; };
const cl = (v, n) => String(v || "").trim().slice(0, n);
const A = (v) => (Array.isArray(v) ? v : []);
const arr = (v, n, l) => A(v).slice(0, n).map((x) => cl(x, l)).filter(Boolean);
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? cl(u, 400) : "");
// Cleans one item from the API (works for places, study notes, recipes and other ideas)
const norm = (p) => ({
  name: cl(p.name, 100), category: COL[p.category] ? p.category : "Other", contentType: cl(p.contentType, 20) || "place",
  area: cl(p.area, 100), city: cl(p.city, 100), address: cl(p.address, 240), summary: cl(p.summary, 600),
  mustTry: arr(p.mustTry, 8, 100), popularItems: arr(p.popularItems, 8, 100), atmosphere: cl(p.atmosphere, 300), priceRange: cl(p.priceRange, 100),
  subject: cl(p.subject, 100), topic: cl(p.topic, 150), keyPoints: arr(p.keyPoints, 12, 400),
  definitions: A(p.definitions).slice(0, 12).map((d) => ({ term: cl(d && d.term, 100), meaning: cl(d && d.meaning, 500) })).filter((d) => d.term),
  flashcards: A(p.flashcards).slice(0, 5).map((f) => ({ question: cl(f && f.question, 300), answer: cl(f && f.answer, 500) })).filter((f) => f.question),
  ingredients: arr(p.ingredients, 20, 200), steps: arr(p.steps, 20, 500), tags: arr(p.tags, 8, 60), evidence: cl(p.evidence, 300),
  latitude: Number(p.latitude) || null, longitude: Number(p.longitude) || null, website: safeUrl(p.website), phone: cl(p.phone, 60),
  openingHours: cl(p.openingHours, 180), cuisine: cl(p.cuisine, 100), osmUrl: safeUrl(p.osmUrl), sourceUrl: safeUrl(p.sourceUrl),
});

// Shrinks a screenshot to max 1024px and returns a JPEG data URL
function shrink(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const i = new Image();
      i.onerror = rej;
      i.onload = () => {
        const s = Math.min(1, 1024 / Math.max(i.width, i.height)), c = document.createElement("canvas");
        c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.7));
      };
      i.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

const D = ({ t, children }) => <details style={{ margin: "8px 0" }}><summary style={{ cursor: "pointer", fontWeight: 800 }}>{t}</summary>{children}</details>;

function Card({ c, onDel }) {
  const q = encodeURIComponent([c.name, c.area, c.city].filter(Boolean).join(", "));
  const place = !c.contentType || c.contentType === "place" || c.contentType === "travel";
  const must = A(c.mustTry), pop = A(c.popularItems), pts = A(c.keyPoints), defs = A(c.definitions), fc = A(c.flashcards), ing = A(c.ingredients), steps = A(c.steps), tags = A(c.tags);
  const maps = "https://www.google.com/maps/search/?api=1&query=" + (c.latitude && c.longitude ? c.latitude + "," + c.longitude : q);
  return (
    <article className="card">
      <div className="hd">
        <span className="sticker" style={{ background: COL[c.category] || COL.Other }}>{EMO[c.category] || "📍"} {c.category}{c.demo ? " · demo" : ""}</span>
        <button className="x" aria-label={"Remove " + c.name} onClick={onDel}>✕</button>
      </div>
      <h3>{c.name}</h3>
      {(c.subject || c.topic) && <p className="loc">{[c.subject, c.topic].filter(Boolean).join(" · ")}</p>}
      {place && (c.area || c.city) && <p className="loc">{[c.area, c.city].filter(Boolean).join(" · ")}</p>}
      {place && c.address && <p className="loc">📍 {c.address}</p>}
      {must.length > 0 && <div className="must">{must.map((m) => <span key={m}>⭐ {m}</span>)}</div>}
      {pop.length > 0 && <p>🔥 Popular: {pop.join(", ")}</p>}
      {c.summary && <p>{c.summary}</p>}
      {c.atmosphere && <p>✨ {c.atmosphere}</p>}
      {c.priceRange && <p>💸 {c.priceRange}</p>}
      {c.cuisine && <p>🍴 Cuisine: {c.cuisine}</p>}
      {c.openingHours && <p>🕒 {c.openingHours}</p>}
      {c.phone && <p>☎️ {c.phone}</p>}
      {pts.length > 0 && <D t={"Key points (" + pts.length + ")"}><ul>{pts.map((k, i) => <li key={i}>{k}</li>)}</ul></D>}
      {defs.length > 0 && <D t={"Definitions (" + defs.length + ")"}><ul>{defs.map((d, i) => <li key={i}><b>{d.term}:</b> {d.meaning}</li>)}</ul></D>}
      {fc.length > 0 && <D t={"Flashcards (" + fc.length + ")"}>{fc.map((f, i) => <D key={i} t={f.question}><p>{f.answer}</p></D>)}</D>}
      {ing.length > 0 && <D t="Ingredients"><ul>{ing.map((k, i) => <li key={i}>{k}</li>)}</ul></D>}
      {steps.length > 0 && <D t="Steps"><ol>{steps.map((k, i) => <li key={i}>{k}</li>)}</ol></D>}
      {tags.length > 0 && <div className="must">{tags.map((t) => <span key={t}>#{t}</span>)}</div>}
      {c.evidence && <p className="hint">From the post: {c.evidence}</p>}
      <div className="row" style={{ flexWrap: "wrap" }}>
        {place && <a className="btn pri" href={maps} target="_blank" rel="noopener noreferrer">📍 Google Maps</a>}
        {place && <a className="btn" href={"https://waze.com/ul?q=" + q + "&navigate=yes"} target="_blank" rel="noopener noreferrer">🚗 Waze</a>}
        {c.osmUrl && <a className="btn" href={c.osmUrl} target="_blank" rel="noopener noreferrer">🗺️ OpenStreetMap</a>}
        {c.website && <a className="btn" href={c.website} target="_blank" rel="noopener noreferrer">🌐 Website</a>}
        {c.sourceUrl && <a className="btn" href={c.sourceUrl} target="_blank" rel="noopener noreferrer">🔗 Source post</a>}
      </div>
      {c.osmUrl && <p className="hint">Place details © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>.</p>}
    </article>
  );
}

export default function App() {
  const [cards, setCards] = useState(load);
  const [tab, setTab] = useState("add");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [imgs, setImgs] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch {} }, [cards]);

  const used = monthCount(cards);
  const cats = ["All", ...new Set(cards.map((c) => c.category))];
  const s = q.toLowerCase();
  const list = cards.filter((c) => (cat === "All" || c.category === cat) && (!s || [c.name, c.area, c.city, c.category, c.summary, c.subject, c.topic, ...A(c.mustTry), ...A(c.keyPoints), ...A(c.tags)].join(" ").toLowerCase().includes(s)));

  async function pick(e) {
    const fs = [...e.target.files].slice(0, 5 - imgs.length);
    e.target.value = "";
    try { const out = await Promise.all(fs.map(shrink)); setImgs([...imgs, ...out]); setMsg(""); } catch { setMsg("Couldn’t read that image. Try another one."); }
  }

  async function extract() {
    const t = text.trim();
    if (!t && !imgs.length) return setMsg("Paste a link or caption, or add screenshots first.");
    const room = FREE - used;
    if (room <= 0) return setMsg("You’ve used your 20 free saves this month. Premium unlocks unlimited saves.");
    setBusy(true); setMsg("Reading your post… 👀");
    try {
      const r = await fetch("/api/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t, images: imgs }) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) {
        console.error("extract failed", r.status, d);
        return setMsg(r.status === 404 ? "AI endpoint not found. Open your deployed Vercel link, because npm run dev can’t run /api." : "AI error (" + r.status + "): " + String((d && (d.detail || d.error)) || "no details").slice(0, 160));
      }
      const seen = new Set();
      const raw = Array.isArray(d.items) ? d.items : Array.isArray(d.places) ? d.places : [];
      const found = raw.map(norm).filter((p) => { const id = p.contentType + ":" + p.name.toLowerCase(); return p.name && !seen.has(id) && seen.add(id); });
      if (!found.length) return setMsg(d.message || "Couldn’t find anything to save. Try the place name plus city, a clearer screenshot or the full caption.");
      const take = found.slice(0, room), at = Date.now();
      setCards([...take.map((c) => ({ id: crypto.randomUUID(), at, ...c })), ...cards]);
      setText(""); setImgs([]); setTab("saved");
      setMsg("Saved " + take.length + " item" + (take.length > 1 ? "s" : "") + "! 🎉" + (found.length > take.length ? " " + (found.length - take.length) + " more didn’t fit in your 20 free saves." : "") + (d.note ? " " + d.note : ""));
    } catch { setMsg("Something went wrong. Try again."); } finally { setBusy(false); }
  }

  return (
    <div className="wrap">
      <div className="top"><h1 className="logo"><span>Saved!</span></h1><div className="pill">{used}/{FREE} free saves</div></div>
      <p className="sub">Save a post. Find the place. 📍</p>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "add"} onClick={() => { setTab("add"); setMsg(""); }}>✨ Add</button>
        <button role="tab" aria-selected={tab === "saved"} onClick={() => { setTab("saved"); setMsg(""); }}>📌 Saved ({cards.length})</button>
      </div>

      {tab === "add" ? (
        <section className="card">
          <h2>Drop a post 👀</h2>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a link or caption, or type a place like “Cipriani NYC”…" />
          {imgs.length > 0 && <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 12 }}>{imgs.map((u, i) => <div key={i} style={{ position: "relative", flex: "none" }}><img src={u} alt={"Screenshot " + (i + 1)} style={{ height: 110, display: "block", border: "2px solid var(--line)", borderRadius: 12 }} /><button aria-label="Remove screenshot" style={{ position: "absolute", top: 4, right: 4, padding: "0 8px", borderRadius: 99 }} onClick={() => setImgs(imgs.filter((_, k) => k !== i))}>✕</button></div>)}</div>}
          <div className="acts">
            <label className="btn file">📸 Add screenshots (up to 5)<input type="file" accept="image/*" multiple onChange={pick} /></label>
          </div>
          <div className="acts">
            <button className="pri" disabled={busy} onClick={extract}>Make my card ✨</button>
            <button onClick={() => { setCards([{ id: crypto.randomUUID(), at: Date.now(), name: "Cloud 9 Café", area: "Tanjung Aru", city: "Kota Kinabalu", category: "Cafe", mustTry: ["Pandan latte", "Gula Melaka croffle"], summary: "Sunset views and a dreamy pastel interior.", demo: true }, ...cards]); setTab("saved"); }}>Try a demo</button>
          </div>
          <p className="msg" aria-live="polite">{msg}</p>
          <p className="hint">Tip: you can type a place name, paste a caption or add screenshots. Links only share what the post makes public, so add screenshots for slides, videos or private posts. One post can give several cards: places, study notes or recipes.</p>
        </section>
      ) : (
        <section>
          {msg && <p className="msg" aria-live="polite">{msg}</p>}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, notes, recipes…" aria-label="Search saved places" />
          <div className="chips">{cats.map((c) => <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
          {list.map((c) => <Card key={c.id} c={c} onDel={() => setCards(cards.filter((k) => k.id !== c.id))} />)}
          {cards.length === 0 && <p className="empty">Nothing saved yet 🫥<br />Add your first post!</p>}
          <div className="card prem"><h3>Saved! Premium ✨</h3><p>Unlimited saves, shared group lists and map view. Coming soon.</p></div>
        </section>
      )}
    </div>
  );
}