import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { SHOP, readShop } from "./Cook.jsx";

const field = { width: "100%", font: "inherit", border: "2px solid var(--line)", borderRadius: 14, padding: 12, background: "var(--bg)", color: "var(--ink)", margin: "8px 0" };

function Shopping() {
  const [list, setList] = useState(readShop);
  const [text, setText] = useState("");
  const save = (next) => { setList(next); try { localStorage.setItem(SHOP, JSON.stringify(next)); } catch {} };
  return (
    <div className="card">
      <h2>Shopping list 🛒</h2>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) save([...list, { text: text.trim(), done: false }]); setText(""); }}><input style={field} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add an item and press Enter" /></form>
      {list.map((x, i) => <label key={i} style={{ display: "block", padding: 6, textDecoration: x.done ? "line-through" : "none" }}><input type="checkbox" checked={x.done} onChange={() => save(list.map((y, k) => (k === i ? { ...y, done: !y.done } : y)))} /> {x.text}</label>)}
      <button onClick={() => save(list.filter((x) => !x.done))}>Clear ticked</button>
    </div>
  );
}

function Plan({ cards, onPatch }) {
  const [visited, setVisited] = useState(true);
  const places = cards.filter((c) => (!c.contentType || c.contentType === "place" || c.contentType === "travel") && (visited || !c.been));
  const chosen = places.filter((c) => c.plan).slice(0, 5);
  const left = chosen.filter((c) => c.latitude && c.longitude);
  const route = left.splice(0, 1);
  const d = (a, b) => Math.hypot(a.latitude - b.latitude, (a.longitude - b.longitude) * Math.cos((a.latitude * Math.PI) / 180));
  while (left.length) { const last = route[route.length - 1]; left.sort((a, b) => d(last, a) - d(last, b)); route.push(left.shift()); }
  route.push(...chosen.filter((c) => !c.latitude || !c.longitude));
  const at = (c) => (c.latitude && c.longitude ? c.latitude + "," + c.longitude : [c.name, c.area, c.city].filter(Boolean).join(", "));
  const url = route.length > 0 && "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(at(route[route.length - 1])) + (route.length > 1 ? "&origin=" + encodeURIComponent(at(route[0])) + "&waypoints=" + encodeURIComponent(route.slice(1, -1).map(at).join("|")) : "");
  return (
    <div className="card">
      <h2>Weekend plan</h2>
      <label><input type="checkbox" checked={visited} onChange={() => setVisited(!visited)} /> Include visited places</label>
      <p className="hint">Pick up to 5. Places without a map pin are searched by name and go last.</p>
      {places.map((c) => <label key={c.id} style={{ display: "block", padding: 6 }}><input type="checkbox" checked={!!c.plan} disabled={!c.plan && chosen.length >= 5} onChange={() => onPatch(c.id, { plan: !c.plan })} /> {c.name}{c.been ? " (visited)" : ""}{!c.latitude && " · no pin"}</label>)}
      {!places.length && <p>Save a place first.</p>}
      {url && <><ol>{route.map((c) => <li key={c.id}>{c.name}</li>)}</ol><a className="btn pri" href={url} target="_blank" rel="noopener noreferrer">Open route</a></>}
    </div>
  );
}

function Together({ cards, session }) {
  const [folders, setFolders] = useState([]);
  const [open, setOpen] = useState(null);
  const [items, setItems] = useState([]);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const check = (r) => { if (r.error) setMsg(r.error.message); return !r.error; };
  async function loadFolders() { const r = await supabase.from("shared_folders").select("*"); if (check(r)) setFolders(r.data); }
  async function loadItems() { const r = await supabase.from("shared_cards").select("id, data").eq("folder_id", open.id); if (check(r)) setItems(r.data); }
  useEffect(() => { if (session) loadFolders(); }, [session?.user?.id]);
  useEffect(() => { if (!open) return; setItems([]); loadItems(); const t = setInterval(loadItems, 15000); return () => clearInterval(t); }, [open?.id]);

  if (!session) return <div className="card"><h2>Shared folders 👯</h2><p>Sign in to create or join one.</p></div>;

  async function call(fn, args) { setMsg(""); if (check(await supabase.rpc(fn, args))) { setText(""); loadFolders(); } }
  async function add(id) {
    const card = cards.find((c) => c.id === id);
    if (!card) return;
    const { note, fav, been, folder, demo, photos, plan, ...data } = card; // private fields stay with you
    if (check(await supabase.from("shared_cards").upsert({ folder_id: open.id, id, data }))) loadItems();
  }
  async function leave() {
    const mine = open.owner === session.user.id;
    const q = mine ? supabase.from("shared_folders").delete().eq("id", open.id) : supabase.from("shared_members").delete().eq("folder_id", open.id).eq("user_id", session.user.id);
    if (check(await q)) { setOpen(null); loadFolders(); }
  }

  return (
    <div className="card">
      <h2>{open ? "👯 " + open.name : "Shared folders 👯"}</h2>
      {open ? <>
        <div className="acts">
          <button onClick={() => setOpen(null)}>Back</button>
          <button onClick={() => navigator.clipboard.writeText(open.invite).then(() => setMsg("Invite code copied. Send it to a friend."), () => setMsg("Invite code: " + open.invite))}>Copy invite code</button>
          <button onClick={leave}>{open.owner === session.user.id ? "Delete for everyone" : "Leave"}</button>
        </div>
        <select style={field} value="" onChange={(e) => add(e.target.value)}><option value="">+ Add one of my cards</option>{cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        {items.map(({ id, data }) => <div key={id} style={{ borderTop: "2px dashed var(--line)", padding: "8px 0" }}><b>{String(data.name)}</b><p>{String(data.summary || "")}</p>{/^https?:\/\//i.test(data.sourceUrl) && <a href={data.sourceUrl} target="_blank" rel="noopener noreferrer">Source </a>}<button onClick={async () => { if (check(await supabase.from("shared_cards").delete().eq("folder_id", open.id).eq("id", id))) loadItems(); }}>Remove</button></div>)}
      </> : <>
        {folders.map((f) => <button key={f.id} style={{ width: "100%", marginBottom: 8 }} onClick={() => setOpen(f)}>{f.name}</button>)}
        <input style={field} value={text} onChange={(e) => setText(e.target.value)} placeholder="New folder name, or an invite code" />
        <div className="acts"><button className="pri" disabled={!text.trim()} onClick={() => call("create_folder", { n: text.trim().slice(0, 40) })}>Create</button><button disabled={!text.trim()} onClick={() => call("join_folder", { code: text.trim() })}>Join with code</button></div>
      </>}
      <p className="msg" aria-live="polite">{msg}</p>
    </div>
  );
}

export default function More({ cards, session, onPatch }) {
  return <section><Together cards={cards} session={session} /><Plan cards={cards} onPatch={onPatch} /><Shopping /></section>;
}