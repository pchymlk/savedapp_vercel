import { useEffect, useState } from "react";

const STEPS = [
  ["textarea", "Start here", "Paste a public social media link or caption, or type a place with its city."],
  [".file", "Or add screenshots", "Add up to 5. This helps when a post has several slides or places."],
  [".acts .pri", "Make your card", "Tap here and Saved! sorts your post into cards."],
  [".tabs button:nth-child(2)", "Your cards", "Find everything you saved here."],
  [".tabs button:nth-child(3)", "Map", "See your saved places on a map."],
  [".tabs button:nth-child(4)", "Folders", "Make your own folders with an icon and colour."],
  [".tabs button:nth-child(5)", "More", "Shared folders, weekend plan and shopping list."],
];

export default function Tour({ onDone }) {
  const [i, setI] = useState(0);
  const [box, setBox] = useState(null);
  const [selector, title, text] = STEPS[i];

  useEffect(() => {
    const el = document.querySelector(selector);
    if (!el) return setBox(null);
    el.scrollIntoView({ block: "center" });
    const measure = () => setBox(el.getBoundingClientRect());
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure);
    return () => { window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure); };
  }, [selector]);

  const below = box && box.bottom + 240 < window.innerHeight;
  const width = Math.min(300, window.innerWidth - 24);
  const left = box ? Math.max(12, Math.min(box.left + box.width / 2 - width / 2, window.innerWidth - width - 12)) : 12;
  const place = !box ? { top: 80 } : below ? { top: box.bottom + 44 } : { bottom: window.innerHeight - box.top + 44 };

  return (
    <div role="dialog" aria-modal="true" aria-label="How to use Saved!" style={{ position: "fixed", inset: 0, zIndex: 3000, background: box ? "transparent" : "rgba(0,0,0,.7)" }}>
      {box && <>
        <div style={{ position: "fixed", top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12, borderRadius: 16, border: "3px solid #ffd24d", boxShadow: "0 0 0 9999px rgba(0,0,0,.7)" }} />
        <div aria-hidden="true" style={{ position: "fixed", left: box.left + box.width / 2 - 14, top: below ? box.bottom + 6 : box.top - 44, fontSize: 32, lineHeight: "36px", width: 28, textAlign: "center", color: "#ffd24d" }}>{below ? "↑" : "↓"}</div>
      </>}
      <div className="card" style={{ position: "fixed", left, width, margin: 0, ...place }}>
        <p className="hint" style={{ margin: 0 }}>Step {i + 1} of {STEPS.length}</p>
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="acts">
          {i > 0 && <button onClick={() => setI(i - 1)}>Back</button>}
          <button className="pri" autoFocus onClick={() => (i === STEPS.length - 1 ? onDone() : setI(i + 1))}>{i === STEPS.length - 1 ? "Got it" : "Next"}</button>
          {i < STEPS.length - 1 && <button onClick={onDone}>Skip</button>}
        </div>
      </div>
    </div>
  );
}