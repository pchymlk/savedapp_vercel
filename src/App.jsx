import { useEffect, useState } from "react";

const KEY = "saved:v1", FREE = 20;
const COL = { Cafe: "#ffd24d", Restaurant: "#ff8ac0", "Street food": "#ffb36b", Dessert: "#f3a6ff", Bar: "#9bd8ff", Attraction: "#b9f3c0", Hotel: "#c9c6ff", Shopping: "#ffe29a", Other: "#e3e3e3" };
const EMO = { Cafe: "☕", Restaurant: "🍽️", "Street food": "🌮", Dessert: "🍰", Bar: "🍹", Attraction: "🏞️", Hotel: "🛏️", Shopping: "🛍️", Other: "📍" };

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const monthCount = (cards) => { const n = new Date(); return cards.filter((c) => { const d = new Date(c.at); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length; };
const cl = (v, n) => String(v || "").trim().slice(0, n);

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
      {c.address && <p className="loc">📍 {c.address}</p>}
      {c.summary && <p>{c.summary}</p>}
      {c.cuisine && <p>🍴 Cuisine: {c.cuisine}</p>}
      {c.openingHours && <p>🕒 Opening hours: {c.openingHours}</p>}
      {c.phone && <p>☎️ {c.phone}</p>}
      <div className="row">
        <a className="btn pri" href={c.latitude && c.longitude ? "https://www.google.com/maps/search/?api=1&query=" + c.latitude + "," + c.longitude : "https://www.google.com/maps/search/?api=1&query=" + q} target="_blank" rel="noopener noreferrer">📍 Google Maps</a>
        <a className="btn" href={"https://waze.com/ul?q=" + q + "&navigate=yes"} target="_blank" rel="noopener noreferrer">🚗 Waze</a>
        {c.osmUrl && <a className="btn" href={c.osmUrl} target="_blank" rel="noopener noreferrer">🗺️ OpenStreetMap</a>}
        {c.website && <a className="btn" href={c.website} target="_blank" rel="noopener noreferrer">🌐 Website</a>}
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
  const list = cards.filter((c) => (cat === "All" || c.category === cat) && (!s || [c.name, c.area, c.city, c.category, c.summary, ...c.mustTry].join(" ").toLowerCase().includes(s)));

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
      const found = (Array.isArray(d.places) ? d.places : []).map((p) => ({ name: cl(p.name, 80), area: cl(p.area, 60), city: cl(p.city, 60), category: COL[p.category] ? p.category : "Other", mustTry: (Array.isArray(p.mustTry) ? p.mustTry : []).slice(0, 3).map((m) => cl(m, 40)).filter(Boolean), summary: cl(p.summary, 100), address: cl(p.address, 240), latitude: Number(p.latitude) || null, longitude: Number(p.longitude) || null, website: cl(p.website, 300), phone: cl(p.phone, 60), openingHours: cl(p.openingHours, 180), cuisine: cl(p.cuisine, 100), osmUrl: cl(p.osmUrl, 300) })).filter((p) => p.name && !seen.has(p.name.toLowerCase()) && seen.add(p.name.toLowerCase()));
      if (!found.length) return setMsg(d.message || "Couldn’t spot a specific place. Try a clearer screenshot or the full caption.");
      const take = found.slice(0, room), at = Date.now();
      setCards([...take.map((c) => ({ id: crypto.randomUUID(), at, ...c })), ...cards]);
      setText(""); setImgs([]); setTab("saved");
      setMsg("Saved " + take.length + " place" + (take.length > 1 ? "s" : "") + "! 🎉" + (found.length > take.length ? " " + (found.length - take.length) + " more didn’t fit in your 20 free saves." : "") + (d.note ? " " + d.note : ""));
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
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a TikTok or Instagram link, or the caption…" />
          {imgs.length > 0 && <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 12 }}>{imgs.map((u, i) => <div key={i} style={{ position: "relative", flex: "none" }}><img src={u} alt={"Screenshot " + (i + 1)} style={{ height: 110, display: "block", border: "2px solid var(--line)", borderRadius: 12 }} /><button aria-label="Remove screenshot" style={{ position: "absolute", top: 4, right: 4, padding: "0 8px", borderRadius: 99 }} onClick={() => setImgs(imgs.filter((_, k) => k !== i))}>✕</button></div>)}</div>}
          <div className="acts">
            <label className="btn file">📸 Add screenshots (up to 5)<input type="file" accept="image/*" multiple onChange={pick} /></label>
          </div>
          <div className="acts">
            <button className="pri" disabled={busy} onClick={extract}>Make my card ✨</button>
            <button onClick={() => { setCards([{ id: crypto.randomUUID(), at: Date.now(), name: "Cloud 9 Café", area: "Tanjung Aru", city: "Kota Kinabalu", category: "Cafe", mustTry: ["Pandan latte", "Gula Melaka croffle"], summary: "Sunset views and a dreamy pastel interior.", demo: true }, ...cards]); setTab("saved"); }}>Try a demo</button>
          </div>
          <p className="msg" aria-live="polite">{msg}</p>
          <p className="hint">Tip: a screenshot or the full caption works best. Links work for public posts but only share the caption and cover image. For photo slides, videos or private posts, add screenshots. One post can give several places.</p>
        </section>
      ) : (
        <section>
          {msg && <p className="msg" aria-live="polite">{msg}</p>}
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