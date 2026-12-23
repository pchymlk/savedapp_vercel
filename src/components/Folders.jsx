import { useState } from "react";

export default function Folders({ names, cards, onOpen, onAdd }) {
  const [name, setName] = useState("");
  const add = () => { if (name.trim()) { onAdd(name.trim().slice(0, 40)); setName(""); } };
  return (
    <section>
      <div className="grid">
        {names.map((n) => (
          <button key={n} className="tile" onClick={() => onOpen(n)}>
            <span>📁</span>{n}<small>{cards.filter((c) => c.folder === n).length} saved</small>
          </button>
        ))}
      </div>
      <input className="field" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New folder name" />
      <button className="pri" onClick={add}>+ Add folder</button>
    </section>
  );
}