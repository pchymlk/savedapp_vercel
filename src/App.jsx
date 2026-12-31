import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { supabase } from "./lib/supabase";
import Study from "./components/Study.jsx";
import "./light.css";
import "./Fun.css";
import Premium from "./components/Premium.jsx";
import Tour from "./components/Tour.jsx";
import Cook from "./components/Cook.jsx";
import More from "./components/More.jsx";
import Folders from "./components/Folders.jsx";
import { makeLink, readLink, downloadCsv } from "./lib/share.js";

const KEY = "saved:v1", FREE = 20;
const COL = { Cafe: "#ffd24d", Restaurant: "#ff8ac0", "Street food": "#ffb36b", Dessert: "#f3a6ff", Bar: "#9bd8ff", Attraction: "#b9f3c0", Hotel: "#c9c6ff", Shopping: "#ffe29a", Study: "#b7e4ff", Recipe: "#ffcf9e", Travel: "#c8f7dc", Fashion: "#ffc2e2", Fitness: "#d6ffa8", Idea: "#fff0a6", Other: "#e3e3e3" };
const EMO = { Cafe: "☕", Restaurant: "🍽️", "Street food": "🌮", Dessert: "🍰", Bar: "🍹", Attraction: "🏞️", Hotel: "🛏️", Shopping: "🛍️", Study: "📚", Recipe: "🍳", Travel: "✈️", Fashion: "👗", Fitness: "💪", Idea: "💡", Other: "📍" };

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const monthCount = (cards) => { const n = new Date(); return cards.filter((c) => { const d = new Date(c.at); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length; };
const cl = (v, n) => String(v || "").trim().slice(0, n);
const LIME = "#d4f08a";
const sel = { flex: 1, font: "inherit", border: "2px solid var(--line)", borderRadius: 14, padding: "8px 10px", background: "var(--bg)", color: "var(--ink)" };
const chip = (on) => ({ padding: "4px 12px", borderRadius: 99, fontSize: 14, background: on ? LIME : undefined, color: on ? "#1c2e1c" : undefined });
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
  flashcards: A(p.flashcards).slice(0, 50).map((f) => ({ question: cl(f && f.question, 300), answer: cl(f && f.answer, 500) })).filter((f) => f.question),
  folder: cl(p.folder, 40), ingredients: arr(p.ingredients, 20, 200), steps: arr(p.steps, 20, 500), tags: arr(p.tags, 8, 60), evidence: cl(p.evidence, 300),
  latitude: Number(p.latitude) || null, longitude: Number(p.longitude) || null, website: safeUrl(p.website), phone: cl(p.phone, 60),
  openingHours: cl(p.openingHours, 180), cuisine: cl(p.cuisine, 100), osmUrl: safeUrl(p.osmUrl), sourceUrl: safeUrl(p.sourceUrl),
});

// Shrinks a screenshot to max 1024px and returns a JPEG data URL
function shrink(file, max = 1024) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const i = new Image();
      i.onerror = rej;
      i.onload = () => {
        const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas");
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

const isPlace = (c) => !c.contentType || c.contentType === "place" || c.contentType === "travel";
const typeFor = (k) => (k === "Study" ? "study" : k === "Recipe" ? "recipe" : ["Fashion", "Fitness", "Idea", "Other"].includes(k) ? "idea" : "place");

function confetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 40; i++) {
    const el = document.createElement("span");
    el.textContent = ["🎉", "✨", "💚", "⭐", "📍"][i % 5];
    el.style.cssText = "position:fixed;top:-30px;z-index:4000;pointer-events:none;font-size:22px;left:" + Math.random() * 95 + "vw";
    document.body.append(el);
    el.animate([{ transform: "none" }, { transform: "translate(" + (Math.random() * 120 - 60) + "px, 110vh) rotate(" + (Math.random() * 720 - 360) + "deg)" }], { duration: 1400 + Math.random() * 1200, easing: "ease-in" }).onfinish = () => el.remove();
  }
}

function Edit({ c, place, folders, onPatch, onSave }) {
  const start = () => ({ name: c.name, category: c.category, folder: c.folder || "", icon: c.icon || "", colour: c.colour || "", area: c.area || "", city: c.city || "", pin: c.latitude && c.longitude ? c.latitude + ", " + c.longitude : "", summary: c.summary || "", mustTry: A(c.mustTry).join(", "), tags: A(c.tags).join(", "), note: c.note || "", photos: A(c.photos) });
  const [f, setF] = useState(start);
  const [status, setStatus] = useState("");
  const changed = JSON.stringify(f) !== JSON.stringify(start());
  const set = (key, value) => { setF((old) => ({ ...old, [key]: value })); setStatus(""); };
  const input = (key, label) => <label style={{ display: "block" }}>{label}<input className="field" value={f[key]} onChange={(e) => set(key, e.target.value)} /></label>;
  const area = (key, label) => <label style={{ display: "block" }}>{label}<textarea style={{ minHeight: 70 }} value={f[key]} onChange={(e) => set(key, e.target.value)} /></label>;
  const list = (t) => t.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 8);
  async function addPhotos(e) {
    const files = [...e.target.files].slice(0, 3 - f.photos.length); e.target.value = "";
    try { const added = await Promise.all(files.map((x) => shrink(x, 600))); set("photos", [...f.photos, ...added].slice(0, 3)); } catch { setStatus("Couldn’t read that picture. Try a JPG or PNG."); }
  }
  async function save() {
    if (!f.name.trim()) return setStatus("Give the card a name.");
    const { pin, ...rest } = f;
    const next = { ...rest, name: f.name.trim(), mustTry: list(f.mustTry), tags: list(f.tags) };
    if (f.category !== c.category) next.contentType = typeFor(f.category);
    if (pin !== start().pin) {
      const m = pin.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
      if (pin.trim() && !(m && Math.abs(m[1]) <= 90 && Math.abs(m[2]) <= 180)) return setStatus("Map pin should look like 5.97, 116.07");
      Object.assign(next, { latitude: m ? Number(m[1]) : null, longitude: m ? Number(m[2]) : null, osmUrl: "" });
    }
    onPatch(next);
    setF({ ...f, name: next.name, mustTry: next.mustTry.join(", "), tags: next.tags.join(", ") });
    setStatus("Saving…");
    setStatus(await onSave({ ...c, ...next, updated: Date.now() }));
  }
  return (
    <D t="✏️ Edit card">
      {input("name", "Name")}
      <label style={{ display: "block" }}>Category<select className="field" value={f.category} onChange={(e) => set("category", e.target.value)}>{Object.keys(COL).map((k) => <option key={k}>{k}</option>)}</select></label>
      <label style={{ display: "block" }}>Folder<select className="field" value={f.folder} onChange={(e) => set("folder", e.target.value)}><option value="">No folder</option>{folders.map((x) => <option key={x}>{x}</option>)}</select></label>
      <p>Icon</p>
      <div className="acts">{["", "❤️", "⭐", "🔥", "🌸", "🎯", "🧋", "🍜", "📚", "🏖️"].map((i) => <button key={i} aria-pressed={f.icon === i} style={{ outline: f.icon === i ? "3px solid var(--ink)" : "none" }} onClick={() => set("icon", i)}>{i || "Auto"}</button>)}</div>
      <p>Card colour</p>
      <div className="acts">{["", "#ff8ac0", "#ffd24d", "#9bd8ff", "#c9c6ff", "#ffb36b", "#b9f3c0"].map((x) => <button key={x} aria-label={x ? "Colour " + x : "Default colour"} aria-pressed={f.colour === x} style={{ background: x || undefined, color: x ? "#1c2e1c" : undefined, minWidth: 44 }} onClick={() => set("colour", x)}>{f.colour === x ? "✓" : x ? " " : "Auto"}</button>)}</div>
      <p>Pictures (up to 3)</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{f.photos.map((u, i) => <div key={i} style={{ position: "relative" }}><img src={u} alt={"Picture " + (i + 1)} style={{ height: 90, borderRadius: 12 }} /><button aria-label="Remove picture" style={{ position: "absolute", top: 2, right: 2, padding: "0 8px" }} onClick={() => set("photos", f.photos.filter((_, k) => k !== i))}>✕</button></div>)}</div>
      {f.photos.length < 3 && <label className="btn file">Add from gallery<input type="file" accept="image/*" multiple onChange={addPhotos} /></label>}
      {place && <>{input("area", "Area")}{input("city", "City")}{input("pin", "Map pin, e.g. 5.97, 116.07")}{input("mustTry", "Must try (separate with commas)")}</>}
      {area("summary", "Description")}
      {input("tags", "Tags (separate with commas)")}
      {area("note", "My notes")}
      <button className="pri" style={{ width: "100%" }} onClick={save}>Save changes</button>
      <p className="msg" aria-live="polite">{status || (changed ? "You have unsaved changes." : "")}</p>
    </D>
  );
}

function Card({ c, onDel, onPatch, onShare, dist, folders, onSave }) {
  const [open, setOpen] = useState(false);
  const q = encodeURIComponent([c.name, c.area, c.city].filter(Boolean).join(", "));
  const place = isPlace(c);
  const must = A(c.mustTry), pop = A(c.popularItems), pts = A(c.keyPoints), defs = A(c.definitions), ing = A(c.ingredients), steps = A(c.steps), tags = A(c.tags);
  const maps = "https://www.google.com/maps/search/?api=1&query=" + (c.latitude && c.longitude ? c.latitude + "," + c.longitude : q);
  return (
    <article className="card" style={c.colour ? { borderColor: c.colour, boxShadow: "5px 5px 0 " + c.colour } : undefined}>
      <div className="hd">
        <span className="sticker" style={{ background: COL[c.category] || COL.Other }}>{c.icon || EMO[c.category] || "📍"} {c.category}{c.demo ? " · demo" : ""}</span>
        <button className="x" aria-label={"Remove " + c.name} onClick={onDel}>✕</button>
      </div>
      <h3>{c.name}</h3>
      {A(c.photos).length > 0 && <div style={{ display: "flex", gap: 8, overflowX: "auto", margin: "8px 0" }}>{(open ? c.photos : c.photos.slice(0, 1)).map((u, i) => <img key={i} src={u} alt={c.name + " picture " + (i + 1)} style={{ height: open ? 180 : 110, borderRadius: 12 }} />)}</div>}
      {!open && <p className="loc">{place ? [c.area, c.city].filter(Boolean).join(" · ") || c.address || <a href={maps} target="_blank" rel="noopener noreferrer">Location not found. Tap to search Google Maps</a> : [c.subject, c.topic].filter(Boolean).join(" · ")}</p>}
      <button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show less ▲" : "Show details ▼"}</button>
      {open && <>
      {place && !c.area && !c.city && !c.address && <p className="loc">Location not found. Tap Google Maps to search, or add it under Edit details.</p>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "4px 0 8px" }}>
        <button style={chip(c.fav)} aria-pressed={!!c.fav} onClick={() => onPatch({ fav: !c.fav })}>{c.fav ? "★ Favourite" : "☆ Favourite"}</button>
        {place && <button style={chip(c.been)} aria-pressed={!!c.been} onClick={() => onPatch({ been: !c.been })}>{c.been ? "✓ Been there" : "○ To visit"}</button>}
        {place && <button style={chip(c.plan)} aria-pressed={!!c.plan} onClick={() => onPatch({ plan: !c.plan })}>{c.plan ? "✓ In weekend plan" : "Add to weekend plan"}</button>}
        <button style={chip(false)} onClick={onShare}>↗ Share</button>
      </div>
      {dist != null && <p className="loc">🧭 {dist < 1 ? Math.round(dist * 1000) + " m" : dist.toFixed(1) + " km"} away</p>}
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
      {(c.contentType === "study" || c.category === "Study" || A(c.flashcards).length > 0) && <Study c={c} onPatch={onPatch} />}
      {ing.length > 0 && <D t="Ingredients"><ul>{ing.map((k, i) => <li key={i}>{k}</li>)}</ul></D>}
      {steps.length > 0 && <D t="Steps"><ol>{steps.map((k, i) => <li key={i}>{k}</li>)}</ol></D>}
      <Cook c={c} />
      {tags.length > 0 && <div className="must">{tags.map((t) => <span key={t}>#{t}</span>)}</div>}
      {c.evidence && <p className="hint">From the post: {c.evidence}</p>}
      <div className="row" style={{ flexWrap: "wrap" }}>
        {place && <a className="btn pri" href={maps} target="_blank" rel="noopener noreferrer">📍 Google Maps</a>}
        {place && <a className="btn" href={"https://waze.com/ul?q=" + q + "&navigate=yes"} target="_blank" rel="noopener noreferrer">🚗 Waze</a>}
        {c.osmUrl && <a className="btn" href={c.osmUrl} target="_blank" rel="noopener noreferrer">🗺️ OpenStreetMap</a>}
        {c.website && !/linktr\.ee/i.test(c.website) && <a className="btn" href={c.website} target="_blank" rel="noopener noreferrer">🌐 Website</a>}
        {c.sourceUrl && <a className="btn" href={c.sourceUrl} target="_blank" rel="noopener noreferrer">🔗 Source post</a>}
      </div>
      {c.osmUrl && <p className="hint">Place details © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>.</p>}
      <Edit c={c} place={place} folders={folders} onPatch={onPatch} onSave={onSave} />
      </>}
    </article>
  );
}

function MapView({ cards }) {
  const el = useRef(null);
  const pins = cards.filter((c) => c.latitude && c.longitude);
  useEffect(() => {
    if (!el.current || !pins.length) return;
    let map, gone = false;
    import("leaflet").then(({ default: L }) => {
    if (gone) return;
    map = L.map(el.current);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
    const pts = pins.map((c) => {
      const box = document.createElement("div"), b = document.createElement("b"), a = document.createElement("a");
      b.textContent = c.name; a.textContent = "Open in Google Maps"; a.href = "https://www.google.com/maps/search/?api=1&query=" + c.latitude + "," + c.longitude; a.target = "_blank"; a.rel = "noopener noreferrer";
      box.append(b, document.createElement("br"), a);
      L.circleMarker([c.latitude, c.longitude], { radius: 10, color: "#1c2e1c", weight: 2, fillColor: COL[c.category] || COL.Other, fillOpacity: 1 }).addTo(map).bindPopup(box);
      return [c.latitude, c.longitude];
    });
    map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
    });
    return () => { gone = true; map?.remove(); };
  }, [cards]);
  return (
    <section className="card">
      <h2>Your map 🗺️</h2>
      {pins.length ? <div ref={el} style={{ height: "55vh", borderRadius: 14, border: "2px solid var(--line)" }} /> : <p>No pins yet. Pins appear for places OpenStreetMap could locate, so add a well-known place and it will show up here.</p>}
      <p className="hint">{pins.length} of {cards.length} saved cards have a map pin.</p>
    </section>
  );
}

export default function App({ onSignIn }) {
  const [cards, setCards] = useState(load);
  const [tab, setTab] = useState("add");
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [imgs, setImgs] = useState([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [keepPics, setKeepPics] = useState(true);
  const [sort, setSort] = useState("new");
  const [filt, setFilt] = useState("all");
  const [pos, setPos] = useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudUserId, setCloudUserId] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [fold, setFold] = useState(null);
  const [gone, setGone] = useState(null);
  const [extra, setExtra] = useState([]);
  const [incoming, setIncoming] = useState(null);
  const folderKey = "saved:folders:" + (session?.user?.id || "guest");
  const folders = [...new Set([...extra, ...cards.map((c) => c.folder).filter(Boolean)])];
  const saveFolders = (next) => { setExtra(next); try { localStorage.setItem(folderKey, JSON.stringify(next)); } catch {} };
  useEffect(() => { try { setExtra(JSON.parse(localStorage.getItem(folderKey) || "[]")); } catch { setExtra([]); } }, [folderKey]);
  useEffect(() => {
    if (window.location.hash.startsWith("#share=")) readLink(window.location.hash).then(setIncoming).catch(() => setMsg("That share link is broken."));
  }, []);

  // Restore the current Supabase session and listen for sign-in/sign-out events.
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMsg(error.message);
      setSession(data?.session || null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      setAuthReady(true);
    });
    return () => {
      alive = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Load cloud cards on sign-in. Guest cards are merged only if they have not
  // already been migrated for this account, so deleted guest cards do not reappear.
  useEffect(() => {
    if (!authReady) return;
    if (!session?.user?.id) {
      setCloudUserId(null);
      setCards(load());
      return;
    }
    let cancelled = false;
    const userId = session.user.id;
    async function loadCloudCards() {
      setCloudUserId(null);
      const { data, error } = await supabase
        .from("saved_items")
        .select("id, data")
        .eq("user_id", userId);
      if (cancelled) return;
      if (error) {
        setMsg("Couldn’t load your cloud saves: " + error.message);
        return;
      }

      const migrationKey = "saved:migrated:" + userId;
      let migratedIds = [];
      try { migratedIds = JSON.parse(localStorage.getItem(migrationKey) || "[]"); } catch {}
      const migrated = new Set(migratedIds);
      const newGuestCards = load().filter((card) => card?.id && !migrated.has(card.id));
      const cloudCards = (data || []).map((row) => row.data).filter((card) => card && card.id);
      const byId = new Map();
      newGuestCards.forEach((card) => byId.set(card.id, card));
      // Keep edits made on this device that haven't reached the account yet
      let cache = [];
      try { cache = JSON.parse(localStorage.getItem("saved:v1:user:" + userId) || "[]"); } catch {}
      const local = new Map(cache.map((card) => [card.id, card]));
      cloudCards.forEach((card) => { const mine = local.get(card.id); byId.set(card.id, (mine?.updated || 0) > (card.updated || 0) ? mine : card); });
      const merged = [...byId.values()];

      if (newGuestCards.length) {
        const rows = newGuestCards.map((card) => ({ id: card.id, user_id: userId, data: card }));
        const { error: migrationError } = await supabase.from("saved_items").upsert(rows, { onConflict: "id" });
        if (cancelled) return;
        if (migrationError) {
          setMsg("Your guest saves couldn’t be moved to your account: " + migrationError.message);
          return;
        }
        try { localStorage.setItem(migrationKey, JSON.stringify([...migratedIds, ...newGuestCards.map((card) => card.id)])); } catch {}
      }
      if (cancelled) return;
      setCards(merged);
      setCloudUserId(userId);
      setMsg("Your saves are synced to your account ☁️");
    }
    loadCloudCards();
    return () => { cancelled = true; };
  }, [authReady, session?.user?.id]);

  // Guest mode keeps using saved:v1. Signed-in cards are cached per account
  // and synced to Supabase; the cloud is never overwritten before it has loaded.
  useEffect(() => {
    if (!authReady) return;
    if (!session?.user?.id) {
      try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch { setMsg("Browser storage is full. Remove some pictures, or they won’t be saved."); }
      return;
    }
    if (cloudUserId !== session.user.id) return;
    const userId = session.user.id;
    try { localStorage.setItem("saved:v1:user:" + userId, JSON.stringify(cards)); } catch {}
    let cancelled = false;
    async function syncCloudCards() {
      if (cards.length) {
        const rows = cards.map((card) => ({ id: card.id, user_id: userId, data: card }));
        const { error } = await supabase.from("saved_items").upsert(rows, { onConflict: "id" });
        if (error && !cancelled) setMsg("Cloud sync issue: " + error.message);
      }
      const { data, error: listError } = await supabase.from("saved_items").select("id").eq("user_id", userId);
      if (cancelled || listError || !data) return;
      const keep = new Set(cards.map((card) => card.id));
      const removeIds = data.map((row) => row.id).filter((id) => !keep.has(id));
      if (removeIds.length) {
        const { error: deleteError } = await supabase.from("saved_items").delete().eq("user_id", userId).in("id", removeIds);
        if (deleteError && !cancelled) setMsg("Cloud sync issue: " + deleteError.message);
      }
    }
    const timer = setTimeout(syncCloudCards, 800); // waits until you stop typing
    return () => { cancelled = true; clearTimeout(timer); };
  }, [cards, authReady, session?.user?.id, cloudUserId]);

  async function signOut() {
    setAuthBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) setMsg(error.message);
    setAuthBusy(false);
  }

  const used = monthCount(cards);
  const cats = ["All", ...new Set(cards.map((c) => c.category))];
  const s = q.toLowerCase();
  const km = (c) => { if (!pos || !c.latitude || !c.longitude) return null; const r = (x) => (x * Math.PI) / 180, h = Math.sin(r(c.latitude - pos.latitude) / 2) ** 2 + Math.cos(r(pos.latitude)) * Math.cos(r(c.latitude)) * Math.sin(r(c.longitude - pos.longitude) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  let list = cards.filter((c) => (!fold || c.folder === fold) && (cat === "All" || c.category === cat) && (!s || [c.name, c.area, c.city, c.category, c.summary, c.subject, c.topic, ...A(c.mustTry), ...A(c.keyPoints), ...A(c.tags)].join(" ").toLowerCase().includes(s))).filter((c) => filt === "all" || (filt === "fav" && c.fav) || (filt === "visit" && isPlace(c) && !c.been) || (filt === "been" && isPlace(c) && c.been));
  if (sort === "az") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "near") list = [...list].sort((a, b) => (km(a) ?? 1e9) - (km(b) ?? 1e9));

  const patch = (id, p) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...p, updated: Date.now() } : c)));
  const where = (c) => [c.area, c.city].filter(Boolean).join(", ");
  const mapsUrl = (c) => "https://www.google.com/maps/search/?api=1&query=" + (c.latitude && c.longitude ? c.latitude + "," + c.longitude : encodeURIComponent([c.name, c.area, c.city].filter(Boolean).join(", ")));
  async function copy(t, ok) { try { await navigator.clipboard.writeText(t); setMsg(ok); } catch { setMsg("Couldn’t copy. Try again."); } }
  async function share(c) {
    const text = c.name + (where(c) ? " – " + where(c) : "");
    if (!isPlace(c)) {
      const notes = [c.name, c.summary, ...A(c.keyPoints), ...A(c.ingredients), ...A(c.steps)].filter(Boolean).join("\n");
      if (navigator.share) { try { await navigator.share({ title: c.name, text: notes }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      return copy(notes, "Copied to share 📋");
    }
    if (navigator.share) { try { await navigator.share({ title: c.name, text, url: mapsUrl(c) }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    copy(text + "\n" + mapsUrl(c), "Copied to share 📋");
  }
  const copyList = () => copy(list.map((c) => "• " + c.name + (where(c) ? " – " + where(c) : "") + (isPlace(c) ? "\n  " + mapsUrl(c) : "")).join("\n"), "Copied " + list.length + " saved items 📋");
  function exportJson() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(cards, null, 2)], { type: "application/json" })); a.download = "saved-backup.json"; a.click(); URL.revokeObjectURL(a.href); }
  async function importJson(e) {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data)) throw new Error("bad");
      const ids = new Set(cards.map((c) => c.id));
      const more = data.filter((c) => c && c.name && !ids.has(c.id)).slice(0, 500).map((c) => ({ ...norm(c), id: cl(c.id, 60) || crypto.randomUUID(), at: Number(c.at) || Date.now(), fav: !!c.fav, been: !!c.been, plan: !!c.plan, icon: cl(c.icon, 8), colour: /^#[0-9a-f]{6}$/i.test(c.colour) ? c.colour : "", photos: A(c.photos).filter((u) => /^data:image\/jpeg;base64,/.test(u)).slice(0, 3), note: cl(c.note, 1000), demo: !!c.demo }));
      setCards([...cards, ...more]); setMsg("Restored " + more.length + " cards ✅");
    } catch { setMsg("That file isn’t a Saved! backup."); }
  }
  function closeShared() { setIncoming(null); window.history.replaceState(null, "", window.location.pathname); }
  function addShared() {
    const name = cl(incoming.name, 40) || "Shared";
    const more = A(incoming.cards).filter((c) => c && c.name).slice(0, Math.max(0, limit - used)).map((c) => ({ ...norm(c), folder: name, id: crypto.randomUUID(), at: Date.now() }));
    setCards((cs) => [...more, ...cs]); setMsg("Added " + more.length + " of " + A(incoming.cards).length + " cards to " + name); closeShared(); setFold(name); setTab("saved");
  }
  async function shareFolder() {
    try { await copy(await makeLink(fold, list.map(({ photos, ...c }) => c)), "Link copied for " + list.length + " cards 🔗"); } catch { setMsg("Couldn’t make a link on this browser."); }
  }
  function deleteFolder() {
    setCards((cs) => cs.map((c) => (c.folder === fold ? { ...c, folder: "" } : c))); saveFolders(extra.filter((f) => f !== fold)); setFold(null);
  }
  function remove(c) { setGone({ c, i: cards.findIndex((k) => k.id === c.id) }); setCards((cs) => cs.filter((k) => k.id !== c.id)); }
  function undo() { setCards((cs) => [...cs.slice(0, gone.i), gone.c, ...cs.slice(gone.i)]); setGone(null); }
  function surprise() {
    const options = list.filter((c) => !c.been && isPlace(c));
    if (!options.length) return setMsg("No unvisited places in this list yet.");
    const c = options[Math.floor(Math.random() * options.length)];
    setQ(c.name); setMsg("How about " + c.name + "? 🎲 Clear the search to see everything.");
  }
  function renameFolder(old, name) {
    setCards((cs) => cs.map((c) => (c.folder === old ? { ...c, folder: name } : c))); saveFolders(extra.map((f) => (f === old ? name : f)).concat(name)); setFold(null);
  }
  function removeFolder(name) {
    setCards((cs) => cs.map((c) => (c.folder === name ? { ...c, folder: "" } : c))); saveFolders(extra.filter((f) => f !== name)); setFold(null);
  }
  // Forgotten saves: at most one nudge a week, for something saved over 7 days ago
  const week = 7 * 864e5;
  const [nudged, setNudged] = useState(() => { try { return Number(localStorage.getItem("saved:nudged")) || 0; } catch { return 0; } });
  const old = cards.filter((c) => !c.been && Date.now() - c.at > week);
  const forgotten = Date.now() - nudged > week && old.length ? old[Math.floor(Date.now() / week) % old.length] : null;
  function doneNudge() { const t = Date.now(); setNudged(t); try { localStorage.setItem("saved:nudged", String(t)); } catch {} }
  const [premium, setPremium] = useState("");
  useEffect(() => {
    setPremium("");
    if (!session) return;
    supabase.from("premium_requests").select("status").order("created_at", { ascending: false }).limit(1).then(({ data }) => { const st = data?.[0]?.status; setPremium(st === "rejected" ? "" : st || ""); });
  }, [session?.user?.id]);
  const limit = premium === "approved" ? 10000 : FREE;
  const [tour, setTour] = useState(() => { try { return !localStorage.getItem("saved:toured"); } catch { return true; } });
  function endTour() { setTour(false); try { localStorage.setItem("saved:toured", "1"); } catch {} }
  async function saveNow(card) {
    const userId = session?.user?.id;
    let onDevice = true;
    try { localStorage.setItem(userId ? "saved:v1:user:" + userId : KEY, JSON.stringify(cards.map((c) => (c.id === card.id ? card : c)))); } catch { onDevice = false; }
    if (!userId) return onDevice ? "Saved on this device ✓" : "Not saved: browser storage is full. Remove some pictures.";
    const { error } = await supabase.from("saved_items").upsert({ id: card.id, user_id: userId, data: card }, { onConflict: "id" });
    return error ? "Not saved to your account: " + error.message : "Saved to your account ✓";
  }
  function onSort(v) {
    setSort(v);
    if (v === "near" && !pos) { if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => setPos({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => setMsg("Allow location access to sort by distance.")); else setMsg("Location isn’t available on this device."); }
  }

  async function pick(e) {
    const fs = [...e.target.files].slice(0, 5 - imgs.length);
    e.target.value = "";
    try { const out = await Promise.all(fs.map(shrink)); setImgs([...imgs, ...out]); setMsg(""); } catch { setMsg("Couldn’t read that image. Use a JPG or PNG screenshot (iPhone HEIC photos may not work)."); }
  }

  async function extract() {
    const t = text.trim();
    if (!t && !imgs.length) return setMsg("Paste a link or caption, or add screenshots first.");
    const room = limit - used;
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
      const have = new Set(cards.map((c) => (c.contentType || "place") + ":" + c.name.toLowerCase() + ":" + (c.city || "").toLowerCase()));
      const fresh = found.filter((p) => !have.has(p.contentType + ":" + p.name.toLowerCase() + ":" + p.city.toLowerCase()));
      if (!fresh.length) return setMsg("You’ve already saved that one ✅");
      const take = fresh.slice(0, room), at = Date.now();
      const photos = keepPics ? await Promise.all(imgs.slice(0, take.length === 1 ? 3 : 1).map(async (u) => shrink(await (await fetch(u)).blob(), 600))) : [];
      setCards([...take.map((c) => ({ id: crypto.randomUUID(), at, ...c, photos })), ...cards]);
      setText(""); setImgs([]); setTab("saved"); confetti();
      setMsg("Saved " + take.length + " item" + (take.length > 1 ? "s" : "") + "! 🎉" + (fresh.length > take.length ? " " + (fresh.length - take.length) + " more didn’t fit in your 20 free saves." : "") + (found.length > fresh.length ? " " + (found.length - fresh.length) + " already saved, skipped." : "") + (d.note ? " " + d.note : ""));
    } catch { setMsg("Something went wrong. Try again."); } finally { setBusy(false); }
  }

  return (
    <div className="wrap">
      <div className="top"><h1 className="logo"><span>Saved!</span></h1><div className="pill">{premium === "approved" ? "Premium ✨" : used + "/" + FREE + " free saves"}</div></div>
      <p className="sub">Save a post. Find the place. 📍</p>
      <div className="account-bar">
        {session?.user ? (
          <>
            <span>☁️ Synced · {session.user.email}</span>
            <button className="account-button" disabled={authBusy} onClick={signOut}>Log out</button>
          </>
        ) : (
          <>
            <span>Using Saved! as a guest</span>
            <button className="account-button" onClick={onSignIn}>Sign in / Create account</button>
          </>
        )}
      </div>
      {incoming && <section className="card"><h3>Shared folder: {cl(incoming.name, 40)}</h3><p>{A(incoming.cards).length} cards</p><div className="acts"><button className="pri" disabled={!authReady || (!!session && cloudUserId !== session.user.id)} onClick={addShared}>Add to my Saved!</button><button onClick={closeShared}>No thanks</button></div></section>}
      <button onClick={() => { setTab("add"); setTour(true); }}>How to use</button>
      {tour && tab === "add" && <Tour onDone={endTour} />}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "add"} onClick={() => { setTab("add"); setMsg(""); }}>✨ Add</button>
        <button role="tab" aria-selected={tab === "saved"} onClick={() => { setTab("saved"); setFold(null); setMsg(""); }}>📌 Saved ({cards.length})</button>
        <button role="tab" aria-selected={tab === "map"} onClick={() => { setTab("map"); setMsg(""); }}>🗺️ Map</button>
        <button role="tab" aria-selected={tab === "folders"} onClick={() => { setTab("folders"); setMsg(""); }}>📁 Folders</button>
        <button role="tab" aria-selected={tab === "more"} onClick={() => { setTab("more"); setMsg(""); }}>🧰 More</button>
      </div>

      {tab === "more" ? (
        <More cards={cards} session={session} onPatch={patch} />
      ) : tab === "folders" ? (
        <Folders names={folders} cards={cards} storageKey={folderKey + ":look"} onRename={renameFolder} onDelete={removeFolder} onAdd={(n) => saveFolders([...new Set([...extra, n])])} onOpen={(n) => { setFold(n); setCat("All"); setTab("saved"); }} />
      ) : tab === "add" ? (
        <section className="card">
          <h2>Drop a post 👀</h2>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste a link or caption, or type a place like “Cipriani NYC”…" />
          {imgs.length > 0 && <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 12 }}>{imgs.map((u, i) => <div key={i} style={{ position: "relative", flex: "none" }}><img src={u} alt={"Screenshot " + (i + 1)} style={{ height: 110, display: "block", border: "2px solid var(--line)", borderRadius: 12 }} /><button aria-label="Remove screenshot" style={{ position: "absolute", top: 4, right: 4, padding: "0 8px", borderRadius: 99 }} onClick={() => setImgs(imgs.filter((_, k) => k !== i))}>✕</button></div>)}</div>}
          <div className="acts">
            <label className="btn file">Choose from gallery (up to 5)<input type="file" accept="image/*" multiple onChange={pick} /></label>
            <label className="btn file">Take a photo<input type="file" accept="image/*" capture="environment" onChange={pick} /></label>
          </div>
          <div className="acts">
            {busy && <div className="loader" aria-hidden="true"><span>🔎</span><span>📍</span><span>✨</span></div>}
            <button className="pri" disabled={busy} onClick={extract}>Make my card ✨</button>
            <button onClick={() => { setCards([{ id: crypto.randomUUID(), at: Date.now(), name: "Cloud 9 Café", area: "Tanjung Aru", city: "Kota Kinabalu", category: "Cafe", mustTry: ["Pandan latte", "Gula Melaka croffle"], summary: "Sunset views and a dreamy pastel interior.", demo: true }, ...cards]); setTab("saved"); }}>Try a demo</button>
          </div>
          <p className="msg" aria-live="polite">{msg}</p>
          {imgs.length > 0 && <label className="hint" style={{ display: "block" }}><input type="checkbox" checked={keepPics} onChange={() => setKeepPics(!keepPics)} /> {imgs.length} of 5 ready. Show them on the card.</label>}
          <p className="hint">Typing a place name? Add the area or city. For posts with several places, upload a screenshot of each slide.</p>
        </section>
      ) : tab === "map" ? (
        <MapView cards={cards} />
      ) : (
        <section>
          {msg && <p className="msg" aria-live="polite">{msg}</p>}
          {fold && <><h2>📁 {fold}</h2><div className="acts" style={{ marginBottom: 12 }}><button disabled={!list.length} onClick={shareFolder}>🔗 Share link</button><button onClick={deleteFolder}>Delete folder</button><button onClick={() => setFold(null)}>Show all</button></div></>}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, notes, recipes…" aria-label="Search saved places" />
          <div className="chips">{cats.map((c) => <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <select aria-label="Filter" value={filt} onChange={(e) => setFilt(e.target.value)} style={sel}><option value="all">All</option><option value="fav">★ Favourites</option><option value="visit">To visit</option><option value="been">Been there</option></select>
            <select aria-label="Sort" value={sort} onChange={(e) => onSort(e.target.value)} style={sel}><option value="new">Newest</option><option value="near">Nearest</option><option value="az">A–Z</option></select>
          </div>
          {forgotten && <div className="card"><p>💭 Remember <b>{forgotten.name}</b>? You saved it {Math.floor((Date.now() - forgotten.at) / 864e5)} days ago.</p><div className="acts"><button className="pri" onClick={() => { setFold(null); setCat("All"); setFilt("all"); setQ(forgotten.name); doneNudge(); }}>Show me</button><button onClick={doneNudge}>Not now</button></div></div>}
          {gone && <div className="acts" style={{ marginBottom: 12 }}><button className="pri" onClick={undo}>↩ Undo delete: {gone.c.name}</button><button aria-label="Dismiss" onClick={() => setGone(null)}>✕</button></div>}
          <button style={{ marginBottom: 12 }} onClick={surprise}>🎲 Surprise me</button>
          {list.map((c) => <Card key={c.id} c={c} dist={km(c)} onPatch={(p) => patch(c.id, p)} onShare={() => share(c)} folders={folders} onSave={saveNow} onDel={() => remove(c)} />)}
          {cards.length === 0 && <p className="empty">Nothing saved yet 🫥<br />Add your first post!</p>}
          <div className="acts" style={{ marginBottom: 20 }}>
            <button disabled={!list.length} onClick={copyList}>📋 Copy list</button>
            <button disabled={!cards.length} onClick={exportJson}>⬇ Backup</button>
            <button disabled={!list.length} onClick={() => downloadCsv(fold || "saved", list)}>📄 CSV</button>
            <label className="btn file">⬆ Restore<input type="file" accept="application/json,.json" onChange={importJson} /></label>
          </div>
          <Premium session={session} status={premium} onSent={() => setPremium("pending")} onSignIn={onSignIn} />
        </section>
      )}
    </div>
  );
}