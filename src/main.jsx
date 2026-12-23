import { createRoot } from "react-dom/client";
import Gate from "./components/gate";
import "./index.css";

createRoot(document.getElementById("root")).render(<Gate />);

if ("serviceWorker" in navigator && import.meta.env.PROD) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));