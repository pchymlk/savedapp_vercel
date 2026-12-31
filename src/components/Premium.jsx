import { useState } from "react";
import { supabase } from "../lib/supabase";

const PRICE = "RM 9.9 / month"; // TODO: put your real price here

export default function Premium({ session, status, onSent, onSignIn }) {
  const [open, setOpen] = useState(false);
  const [ref, setRef] = useState("");
  const [msg, setMsg] = useState("");
  async function send() {
    const { error } = await supabase.from("premium_requests").insert({ user_id: session.user.id, reference: ref.trim() });
    if (error) setMsg(error.message); else onSent();
  }
  return (
    <div className="card prem">
      <h3>Saved! Premium</h3>
      {status === "approved" ? <p>Premium is active. Unlimited saves ✨</p> : status === "pending" ? <p>Payment sent. Pending verification ⏳</p> : <><p>Unlimited saves.</p><button onClick={() => setOpen(true)}>Upgrade to Premium</button></>}
      {open && !status && (
        <div role="dialog" aria-label="Upgrade to Premium" style={{ position: "fixed", inset: 0, zIndex: 2000, background: "var(--bg)", color: "var(--ink)", overflowY: "auto", padding: 24, textAlign: "center" }}>
          <button onClick={() => setOpen(false)}>✕ Close</button>
          <h2>Saved! Premium</h2>
          <p>{PRICE} · unlimited saves</p>
          {session ? <>
            <img src="/duitnow-qr.jpg" alt="DuitNow QR code" style={{ maxWidth: 260, width: "100%" }} />
            <p>Scan to pay, then enter your receipt reference.</p>
            <input className="field" value={ref} maxLength={60} onChange={(e) => setRef(e.target.value)} placeholder="Receipt reference" />
            <button className="pri" disabled={ref.trim().length < 4} onClick={send}>I’ve paid</button>
            <p>{msg}</p>
          </> : <button className="pri" onClick={onSignIn}>Sign in to upgrade</button>}
        </div>
      )}
    </div>
  );
}