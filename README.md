# Saved!

This project uses the files you supplied, arranged into the folder structure expected by Vite and Vercel.

## Folder structure

- `index.html` — website entry point
- `src/App.jsx` — app interface and functionality
- `src/main.jsx` — React entry point
- `src/index.css` — app styling
- `api/extract.js` — server-side Gemini API endpoint
- `vite.config.js` — Vite configuration

## Run the website

In Terminal, from this folder, run:

```bash
npm install
npm run dev
```

The local website will open at the address Vite prints in Terminal.

## Deploy with Vercel

1. Create a Vercel account and install/login to its CLI:
   `npx vercel login`
2. From this folder run:
   `npx vercel`
3. Add your Gemini key:
   `npx vercel env add GEMINI_API_KEY`
   Select Production (and Preview if you want preview deployments).
4. Deploy:
   `npx vercel --prod`

The app calls `/api/extract`, which Vercel runs as a server-side function. Keep the Gemini key in Vercel Environment Variables; never put it in browser code.

## Notes

- The saved places are stored in the browser's local storage, not synced between devices.
- TikTok/Instagram links alone are not fetched. Paste the caption or upload a screenshot.
- The API uses the model name configured in `api/extract.js` or `GEMINI_MODEL`.
- Gemini usage may be subject to quotas or charges. Check Google AI Studio before using it heavily.
