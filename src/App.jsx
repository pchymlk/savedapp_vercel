import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "./supabase";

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

function Card({ c, onDel, onPatch, onShare, dist }) {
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
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "4px 0 8px" }}>
        <button style={chip(c.fav)} aria-pressed={!!c.fav} onClick={() => onPatch({ fav: !c.fav })}>{c.fav ? "★ Favourite" : "☆ Favourite"}</button>
        <button style={chip(c.been)} aria-pressed={!!c.been} onClick={() => onPatch({ been: !c.been })}>{c.been ? "✓ Been there" : "○ To visit"}</button>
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
      {fc.length > 0 && <D t={"Flashcards (" + fc.length + ")"}>{fc.map((f, i) => <D key={i} t={f.question}><p>{f.answer}</p></D>)}</D>}
      {ing.length > 0 && <D t="Ingredients"><ul>{ing.map((k, i) => <li key={i}>{k}</li>)}</ul></D>}
      {steps.length > 0 && <D t="Steps"><ol>{steps.map((k, i) => <li key={i}>{k}</li>)}</ol></D>}
      {tags.length > 0 && <div className="must">{tags.map((t) => <span key={t}>#{t}</span>)}</div>}
      {c.evidence && <p className="hint">From the post: {c.evidence}</p>}
      <D t="📝 My notes"><textarea value={c.note || ""} onChange={(e) => onPatch({ note: e.target.value })} placeholder="Who to go with, what to order…" style={{ minHeight: 70 }} /></D>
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

function MapView({ cards }) {
  const el = useRef(null);
  const pins = cards.filter((c) => c.latitude && c.longitude);
  useEffect(() => {
    if (!el.current || !pins.length) return;
    const map = L.map(el.current);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
    const pts = pins.map((c) => {
      const box = document.createElement("div"), b = document.createElement("b"), a = document.createElement("a");
      b.textContent = c.name; a.textContent = "Open in Google Maps"; a.href = "https://www.google.com/maps/search/?api=1&query=" + c.latitude + "," + c.longitude; a.target = "_blank"; a.rel = "noopener noreferrer";
      box.append(b, document.createElement("br"), a);
      L.circleMarker([c.latitude, c.longitude], { radius: 10, color: "#1c2e1c", weight: 2, fillColor: COL[c.category] || COL.Other, fillOpacity: 1 }).addTo(map).bindPopup(box);
      return [c.latitude, c.longitude];
    });
    map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
    return () => map.remove();
  }, [cards]);
  return (
    <section className="card">
      <h2>Your map 🗺️</h2>
      {pins.length ? <div ref={el} style={{ height: "55vh", borderRadius: 14, border: "2px solid var(--line)" }} /> : <p>No pins yet. Pins appear for places OpenStreetMap could locate, so add a well-known place and it will show up here.</p>}
      <p className="hint">{pins.length} of {cards.length} saved cards have a map pin.</p>
    </section>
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
  const [sort, setSort] = useState("new");
  const [filt, setFilt] = useState("all");
  const [pos, setPos] = useState(null);
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudUserId, setCloudUserId] = useState(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  // Restore the current Supabase session and listen for sign-in/sign-out events.
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setAuthError(error.message);
      setSession(data?.session || null);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      setAuthReady(true);
      setAuthError("");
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
      cloudCards.forEach((card) => byId.set(card.id, card));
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
      try { localStorage.setItem(KEY, JSON.stringify(cards)); } catch {}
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
    syncCloudCards();
    return () => { cancelled = true; };
  }, [cards, authReady, session?.user?.id, cloudUserId]);

  async function submitEmailAuth(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const result = authMode === "signup"
        ? await supabase.auth.signUp({ email: authEmail.trim(), password: authPassword, options: { emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
      if (result.error) throw result.error;
      if (authMode === "signup" && !result.data.session) {
        setAuthError("Check your email for the confirmation link, then come back to sign in.");
      } else {
        setShowAuth(false);
        setAuthPassword("");
      }
    } catch (error) {
      setAuthError(error.message || "Couldn’t sign you in. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signInGoogle() {
    setAuthBusy(true);
    setAuthError("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) { setAuthError(error.message); setAuthBusy(false); }
  }

  async function signOut() {
    setAuthBusy(true);
    const { error } = await supabase.auth.signOut();
    if (error) setAuthError(error.message);
    setAuthBusy(false);
  }

  const used = monthCount(cards);
  const cats = ["All", ...new Set(cards.map((c) => c.category))];
  const s = q.toLowerCase();
  const km = (c) => { if (!pos || !c.latitude || !c.longitude) return null; const r = (x) => (x * Math.PI) / 180, h = Math.sin(r(c.latitude - pos.latitude) / 2) ** 2 + Math.cos(r(pos.latitude)) * Math.cos(r(c.latitude)) * Math.sin(r(c.longitude - pos.longitude) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
  let list = cards.filter((c) => (cat === "All" || c.category === cat) && (!s || [c.name, c.area, c.city, c.category, c.summary, c.subject, c.topic, ...A(c.mustTry), ...A(c.keyPoints), ...A(c.tags)].join(" ").toLowerCase().includes(s))).filter((c) => filt === "all" || (filt === "fav" && c.fav) || (filt === "visit" && !c.been) || (filt === "been" && c.been));
  if (sort === "az") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "near") list = [...list].sort((a, b) => (km(a) ?? 1e9) - (km(b) ?? 1e9));

  const patch = (id, p) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const where = (c) => [c.area, c.city].filter(Boolean).join(", ");
  const mapsUrl = (c) => "https://www.google.com/maps/search/?api=1&query=" + (c.latitude && c.longitude ? c.latitude + "," + c.longitude : encodeURIComponent([c.name, c.area, c.city].filter(Boolean).join(", ")));
  async function copy(t, ok) { try { await navigator.clipboard.writeText(t); setMsg(ok); } catch { setMsg("Couldn’t copy. Try again."); } }
  async function share(c) {
    const text = c.name + (where(c) ? " – " + where(c) : "");
    if (navigator.share) { try { await navigator.share({ title: c.name, text, url: mapsUrl(c) }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    copy(text + "\n" + mapsUrl(c), "Copied to share 📋");
  }
  const copyList = () => copy(list.map((c) => "• " + c.name + (where(c) ? " – " + where(c) : "") + "\n  " + mapsUrl(c)).join("\n"), "Copied " + list.length + " saved items 📋");
  function exportJson() { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(cards, null, 2)], { type: "application/json" })); a.download = "saved-backup.json"; a.click(); URL.revokeObjectURL(a.href); }
  async function importJson(e) {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data)) throw new Error("bad");
      const ids = new Set(cards.map((c) => c.id));
      const more = data.filter((c) => c && c.name && !ids.has(c.id)).slice(0, 500).map((c) => ({ ...norm(c), id: cl(c.id, 60) || crypto.randomUUID(), at: Number(c.at) || Date.now(), fav: !!c.fav, been: !!c.been, note: cl(c.note, 1000), demo: !!c.demo }));
      setCards([...cards, ...more]); setMsg("Restored " + more.length + " cards ✅");
    } catch { setMsg("That file isn’t a Saved! backup."); }
  }
  function onSort(v) {
    setSort(v);
    if (v === "near" && !pos) { if (navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => setPos({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => setMsg("Allow location access to sort by distance.")); else setMsg("Location isn’t available on this device."); }
  }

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
      const have = new Set(cards.map((c) => (c.contentType || "place") + ":" + c.name.toLowerCase() + ":" + (c.city || "").toLowerCase()));
      const fresh = found.filter((p) => !have.has(p.contentType + ":" + p.name.toLowerCase() + ":" + p.city.toLowerCase()));
      if (!fresh.length) return setMsg("You’ve already saved that one ✅");
      const take = fresh.slice(0, room), at = Date.now();
      setCards([...take.map((c) => ({ id: crypto.randomUUID(), at, ...c })), ...cards]);
      setText(""); setImgs([]); setTab("saved");
      setMsg("Saved " + take.length + " item" + (take.length > 1 ? "s" : "") + "! 🎉" + (fresh.length > take.length ? " " + (fresh.length - take.length) + " more didn’t fit in your 20 free saves." : "") + (found.length > fresh.length ? " " + (found.length - fresh.length) + " already saved, skipped." : "") + (d.note ? " " + d.note : ""));
    } catch { setMsg("Something went wrong. Try again."); } finally { setBusy(false); }
  }

  return (
    <div className="wrap">
      <div className="top"><h1 className="logo"><span>Saved!</span></h1><div className="pill">{used}/{FREE} free saves</div></div>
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
            <button className="account-button" onClick={() => { setShowAuth(!showAuth); setAuthError(""); }}>Sign in / Create account</button>
          </>
        )}
      </div>
      {showAuth && !session?.user && (
        <section className="card auth-card">
          <h2>{authMode === "login" ? "Welcome back 👋" : "Create your account ✨"}</h2>
          <p className="hint">Sign in to keep your saved cards synced across devices. You can also keep using guest mode.</p>
          <button className="google-button" type="button" disabled={authBusy} onClick={signInGoogle}>Continue with Google</button>
          <div className="auth-divider">or continue with email</div>
          <form onSubmit={submitEmailAuth}>
            <label className="auth-label">Email</label>
            <input type="email" autoComplete="email" required value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" />
            <label className="auth-label">Password</label>
            <input type="password" autoComplete={authMode === "signup" ? "new-password" : "current-password"} minLength={6} required value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="At least 6 characters" />
            {authError && <p className="auth-error" role="alert">{authError}</p>}
            <button className="pri auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
          </form>
          <button className="auth-switch" type="button" onClick={() => { setAuthMode(authMode === "login" ? "signup" : "login"); setAuthError(""); }}>{authMode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}</button>
          <button className="auth-switch" type="button" onClick={() => setShowAuth(false)}>Continue as guest</button>
        </section>
      )}
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "add"} onClick={() => { setTab("add"); setMsg(""); }}>✨ Add</button>
        <button role="tab" aria-selected={tab === "saved"} onClick={() => { setTab("saved"); setMsg(""); }}>📌 Saved ({cards.length})</button>
        <button role="tab" aria-selected={tab === "map"} onClick={() => { setTab("map"); setMsg(""); }}>🗺️ Map</button>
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
      ) : tab === "map" ? (
        <MapView cards={cards} />
      ) : (
        <section>
          {msg && <p className="msg" aria-live="polite">{msg}</p>}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, notes, recipes…" aria-label="Search saved places" />
          <div className="chips">{cats.map((c) => <button key={c} aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <select aria-label="Filter" value={filt} onChange={(e) => setFilt(e.target.value)} style={sel}><option value="all">All</option><option value="fav">★ Favourites</option><option value="visit">To visit</option><option value="been">Been there</option></select>
            <select aria-label="Sort" value={sort} onChange={(e) => onSort(e.target.value)} style={sel}><option value="new">Newest</option><option value="near">Nearest</option><option value="az">A–Z</option></select>
          </div>
          {list.map((c) => <Card key={c.id} c={c} dist={km(c)} onPatch={(p) => patch(c.id, p)} onShare={() => share(c)} onDel={() => setCards(cards.filter((k) => k.id !== c.id))} />)}
          {cards.length === 0 && <p className="empty">Nothing saved yet 🫥<br />Add your first post!</p>}
          <div className="acts" style={{ marginBottom: 20 }}>
            <button disabled={!list.length} onClick={copyList}>📋 Copy list</button>
            <button disabled={!cards.length} onClick={exportJson}>⬇ Backup</button>
            <label className="btn file">⬆ Restore<input type="file" accept="application/json,.json" onChange={importJson} /></label>
          </div>
          <div className="card prem"><h3>Saved! Premium ✨</h3><p>Unlimited saves and shared group lists. Coming soon.</p></div>
        </section>
      )}
    </div>
  );
}