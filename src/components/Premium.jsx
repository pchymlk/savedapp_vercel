
import { useState } from "react";
import { supabase } from "../lib/supabase";

const PRICE = "RM 9.90 / month";
const BUCKET = "premium-receipts";
const MAX_SIZE = 5 * 1024 * 1024;

export default function Premium({
  session,
  status,
  onSent,
  onSignIn,
}) {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function send() {
    if (!session) {
      onSignIn?.();
      return;
    }

    if (!file) {
      setMsg("Please upload your payment receipt.");
      return;
    }

    if (file.size > MAX_SIZE) {
      setMsg("Your receipt must be smaller than 5 MB.");
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(file.type)) {
      setMsg("Please upload a JPG, PNG, WEBP or PDF file.");
      return;
    }

    setLoading(true);
    setMsg("");

    let uploadedPath = null;

    try {
      const userId = session.user.id;
      const extension = file.name.split(".").pop().toLowerCase();

      uploadedPath = `${userId}/${Date.now()}.${extension}`;

      // Upload receipt to private Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(uploadedPath, file, {
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        throw uploadError;
      }

      // Submit payment request
      const { error: insertError } = await supabase
        .from("premium_requests")
        .insert({
          user_id: userId,
          receipt_path: uploadedPath,
          status: "pending",
        });

      if (insertError) {
        throw insertError;
      }

      setMsg("Your payment has been submitted! Waiting for approval.");
      setFile(null);

      // Refresh the user's Premium status
      await onSent?.();

      setOpen(false);
    } catch (error) {
      console.error("Premium payment submission error:", error);

      // Remove uploaded receipt if database submission failed
      if (uploadedPath) {
        await supabase.storage
          .from(BUCKET)
          .remove([uploadedPath]);
      }

      setMsg(error.message || "Unable to submit payment. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card prem">
      <h3>Saved! Premium</h3>

      {status === "approved" ? (
        <p>Premium is active. Unlimited saves ✨</p>
      ) : status === "pending" ? (
        <p>Payment submitted. Waiting for verification ⏳</p>
      ) : status === "rejected" ? (
        <>
          <p>Your previous payment was rejected.</p>
          <button onClick={() => setOpen(true)}>
            Submit a new payment
          </button>
        </>
      ) : (
        <>
          <p>Unlimited saves with Saved! Premium.</p>
          <button onClick={() => setOpen(true)}>
            Upgrade to Premium
          </button>
        </>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Upgrade to Premium"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2000,
            background: "var(--bg)",
            color: "var(--ink)",
            overflowY: "auto",
            padding: 24,
            textAlign: "center",
          }}
        >
          <button
            onClick={() => {
              setOpen(false);
              setMsg("");
            }}
          >
            ✕ Close
          </button>

          <h2>Saved! Premium</h2>

          <p>{PRICE}</p>
          <p>Unlimited saves, whenever you need them.</p>

          {session ? (
            <>
              <img
                src="/duitnow-qr.jpg"
                alt="Saved! Premium DuitNow payment QR code"
                style={{
                  maxWidth: 260,
                  width: "100%",
                  borderRadius: 12,
                }}
              />

              <p>
                Scan the QR code using your banking app
                to complete your payment.
              </p>

              <p>
                Once you've paid, upload your payment receipt below.
              </p>

              <div style={{ margin: "20px auto", maxWidth: 400 }}>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] || null);
                    setMsg("");
                  }}
                  className="field"
                  style={{ width: "100%" }}
                />

                {file && (
                  <p style={{ fontSize: 13 }}>
                    Selected receipt: {file.name}
                  </p>
                )}

                <p style={{ fontSize: 12, opacity: 0.7 }}>
                  Accepted formats: JPG, PNG, WEBP and PDF.
                  Maximum size: 5 MB.
                </p>

                <button
                  className="pri"
                  disabled={!file || loading}
                  onClick={send}
                  style={{ width: "100%", marginTop: 12 }}
                >
                  {loading
                    ? "Submitting..."
                    : "Submit payment receipt"}
                </button>
              </div>

              {msg && (
                <p role="status" style={{ marginTop: 12 }}>
                  {msg}
                </p>
              )}

              <small>
                Your receipt will be reviewed by the Saved!
                team before Premium is activated.
              </small>
            </>
          ) : (
            <button
              className="pri"
              onClick={onSignIn}
            >
              Sign in to upgrade
            </button>
          )}
        </div>
      )}
    </div>
  );
}
