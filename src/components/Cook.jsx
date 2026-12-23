import { useEffect, useState } from "react";

export const SHOP = "saved:shop";
export const readShop = () => { try { return JSON.parse(localStorage.getItem(SHOP) || "[]"); } catch { return []; } };

export default function Cook({ c }) {
  const steps = c.steps || [], ing = c.ingredients || [];
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const [end, setEnd] = useState(0);
  const [left, setLeft] = useState(0);
  const [note, setNote] = useState("");
  const found = String(steps[i] || "").match(/(\d+)\s*(hour|hr|min|sec)/i);
  const secs = found ? found[1] * (/^h/i.test(found[2]) ? 3600 : /^m/i.test(found[2]) ? 60 : 1) : 0;

  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(s);
      if (!s) { setEnd(0); setNote("⏰ Time’s up!"); navigator.vibrate?.(500); }
    }, 500);
    return () => clearInterval(t);
  }, [end]);

  function addToList() {
    const list = readShop(), have = new Set(list.map((x) => x.text));
    try { localStorage.setItem(SHOP, JSON.stringify([...list, ...ing.filter((t) => !have.has(t)).map((text) => ({ text, done: false }))])); setNote("Added to your shopping list 🛒"); } catch { setNote("Couldn’t save the list."); }
  }

  if (!steps.length && !ing.length) return null;
  if (!open) return <button className="pri" style={{ marginBottom: 8 }} onClick={() => setOpen(true)}>👩‍🍳 Cook mode</button>;
  return (
    <div role="dialog" aria-label={"Cooking " + c.name} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "var(--bg)", overflowY: "auto", padding: 24 }}>
      <button onClick={() => setOpen(false)}>✕ Close</button>
      <h2>{c.name}</h2>
      <details><summary>Ingredients ({ing.length})</summary>{ing.map((t) => <label key={t} style={{ display: "block", padding: 6 }}><input type="checkbox" /> {t}</label>)}<button onClick={addToList}>🛒 Add to shopping list</button></details>
      {steps.length > 0 && <>
        <p>Step {i + 1} of {steps.length}</p>
        <p style={{ fontSize: 28 }}>{steps[i]}</p>
        {secs > 0 && !end && <button onClick={() => { setLeft(secs); setEnd(Date.now() + secs * 1000); setNote(""); }}>⏱ Start {found[0]} timer</button>}
        {end > 0 && <button onClick={() => setEnd(0)}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} · Stop</button>}
        <div className="acts"><button disabled={!i} onClick={() => setI(i - 1)}>Back</button><button className="pri" disabled={i >= steps.length - 1} onClick={() => setI(i + 1)}>Next step</button></div>
      </>}
      <p className="msg" aria-live="polite">{note}</p>
    </div>
  );
}