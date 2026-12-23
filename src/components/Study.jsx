import { useState } from "react";

export default function Study({ c, onPatch }) {
  const cards = c.flashcards || [];
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const now = cards[i % (cards.length || 1)];
  const go = () => { setShow(false); setI((i + 1) % cards.length); };
  const save = (flashcards) => onPatch({ flashcards: flashcards.slice(0, 50) });

  function generate() {
    const made = [
      ...(c.definitions || []).map((d) => ({ question: "What is " + d.term + "?", answer: d.meaning })),
      ...(c.keyPoints || []).map((k, n) => ({ question: (c.topic || c.name) + ": recall key point " + (n + 1), answer: k })),
    ];
    const have = new Set(cards.map((f) => f.question));
    save([...cards, ...made.filter((f) => !have.has(f.question))]);
  }

  return (
    <details style={{ margin: "8px 0" }}>
      <summary style={{ cursor: "pointer", fontWeight: 800 }}>🧠 Flashcards ({cards.length})</summary>
      {now && <>
        <button style={{ width: "100%", minHeight: 110, marginTop: 8 }} onClick={() => setShow(!show)}>{show ? now.answer : now.question}</button>
        <div className="acts">
          <button onClick={go}>Next ({(i % cards.length) + 1}/{cards.length})</button>
          <button onClick={() => { save(cards.filter((f) => f !== now)); setShow(false); }}>Delete</button>
        </div>
      </>}
      {((c.definitions || []).length > 0 || (c.keyPoints || []).length > 0) && <div className="acts"><button onClick={generate}>✨ Make from notes</button></div>}
      <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Your question" />
      <input className="field" value={a} onChange={(e) => setA(e.target.value)} placeholder="Answer" />
      <button disabled={!q.trim() || !a.trim()} onClick={() => { save([...cards, { question: q.trim(), answer: a.trim() }]); setQ(""); setA(""); }}>+ Add card</button>
    </details>
  );
}