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
    setBox(null);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "instant" });
    let frame, last = "";
    // Re-measure every frame, so animations, scrolling and phone toolbars can't leave the highlight behind
    const track = () => {
      const r = el.getBoundingClientRect(), h = window.innerHeight;
      const key = [r.top, r.left, r.width, r.height, h].map(Math.round).join();
      if (key !== last) { last = key; setBox({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, screen: h }); }
      frame = requestAnimationFrame(track);
    };
    track();
    return () => cancelAnimationFrame(frame);
  }, [selector]);

  // The text sits at the far end of the screen from the highlighted button
  const below = box && box.top + box.height / 2 < box.screen / 2;
  const sheet = below || !box ? { bottom: "calc(12px + env(safe-area-inset-bottom, 0px))" } : { top: "calc(12px + env(safe-area-inset-top, 0px))" };

  return (
    <div role="dialog" aria-modal="true" aria-label="How to use Saved!" style={{ position: "fixed", inset: 0, zIndex: 3000, background: box ? "transparent" : "rgba(0,0,0,.7)" }}>
      {box && <>
        <div style={{ position: "fixed", top: box.top - 6, left: box.left - 6, width: box.width + 12, height: box.height + 12, borderRadius: 16, border: "3px solid #ffd24d", boxShadow: "0 0 0 9999px rgba(0,0,0,.7)" }} />
        <div aria-hidden="true" style={{ position: "fixed", left: box.left + box.width / 2 - 14, top: below ? box.bottom + 6 : box.top - 44, fontSize: 32, lineHeight: "36px", width: 28, textAlign: "center", color: "#ffd24d" }}>{below ? "↑" : "↓"}</div>
      </>}
      <div className="card" style={{ position: "fixed", left: 12, right: 12, maxWidth: 360, maxHeight: "40%", overflowY: "auto", margin: "0 auto", animation: "none", ...sheet }}>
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