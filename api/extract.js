
const UA = "Mozilla/5.0 (compatible; SavedApp/2.1)";
const FB_UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

const ALLOWED_HOSTS = [
  "tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com",
  "m.tiktok.com",
  "instagram.com",
  "l.instagram.com"
];

const get = (url, options = {}) =>
  fetch(url, {
    signal: AbortSignal.timeout(6500),
    ...options
  });

const dec = (s) => String(s || "")
  .replace(/&quot;/g, '"')
  .replace(/&#0?39;|&#x27;/g, "'")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&#x([\da-f]+);/gi, (_, h) =>
    String.fromCodePoint(parseInt(h, 16))
  )
  .replace(/&#(\d+);/g, (_, d) =>
    String.fromCodePoint(+d)
  )
  .replace(/&amp;/g, "&");

const strip = (html) =>
  dec(String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
  ).replace(/\s+/g, " ").trim();

function hostAllowed(host) {
  const h = String(host || "")
    .toLowerCase()
    .replace(/^www\./, "");

  return ALLOWED_HOSTS.some(domain =>
    h === domain || h.endsWith("." + domain)
  );
}

function extractLink(text) {
  const match = String(text || "")
    .match(/https?:\/\/[^\s<>"']+/i);

  if (!match) return "";

  return match[0].replace(/[),.!?\]}]+$/g, "");
}

function readMeta(html, key) {
  const tags = String(html || "").match(/<meta\b[^>]*>/gi) || [];

  for (const tag of tags) {
    const readAttr = (name) => {
      const m = tag.match(
        new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "i")
      );

      return m ? dec(m[2]) : "";
    };

    const name = (
      readAttr("property") ||
      readAttr("name") ||
      readAttr("itemprop")
    ).toLowerCase();

    if (name === key.toLowerCase()) {
      return readAttr("content");
    }
  }

  return "";
}

function htmlTitle(html) {
  const m = String(html || "").match(
    /<title[^>]*>([\s\S]*?)<\/title>/i
  );

  return m ? strip(m[1]) : "";
}

async function resolveSocialUrl(input) {
  let current;

  try {
    current = new URL(input);
  } catch {
    return "";
  }

  if (
    !/^https?:$/.test(current.protocol) ||
    !hostAllowed(current.hostname)
  ) {
    return "";
  }

  for (let i = 0; i < 5; i++) {
    try {
      const response = await get(current.href, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": UA,
          "Accept": "text/html,*/*"
        }
      });

      const location = response.headers.get("location");

      try {
        await response.body?.cancel();
      } catch {}

      if (
        response.status >= 300 &&
        response.status < 400 &&
        location
      ) {
        const next = new URL(location, current);

        if (!hostAllowed(next.hostname)) break;

        current = next;
        continue;
      }

      break;
    } catch {
      break;
    }
  }

  current.hash = "";
  return current.href;
}

async function readPublicPage(url) {
  for (const agent of [FB_UA, UA]) {
    try {
      const response = await get(url, {
        headers: {
          "User-Agent": agent,
          "Accept": "text/html,application/xhtml+xml"
        }
      });

      if (!response.ok) continue;

      const html = await response.text();

      const title =
        readMeta(html, "og:title") ||
        readMeta(html, "twitter:title") ||
        htmlTitle(html);

      const description =
        readMeta(html, "og:description") ||
        readMeta(html, "twitter:description") ||
        readMeta(html, "description");

      const image =
        readMeta(html, "og:image") ||
        readMeta(html, "twitter:image");

      const text = [title, description]
        .filter(Boolean)
        .join("\n");

      if (text || image) {
        return { text, thumb: image };
      }
    } catch {}
  }

  return { text: "", thumb: "" };
}

async function readLink(input) {
  let parsed;

  try {
    parsed = new URL(input);
  } catch {
    return null;
  }

  if (!hostAllowed(parsed.hostname)) return null;

  const finalUrl = await resolveSocialUrl(input) || input;
  const host = new URL(finalUrl).hostname.toLowerCase();

  const isTikTok =
    /(^|\.)tiktok\.com$/.test(host) ||
    /(^|\.)(vm|vt)\.tiktok\.com$/.test(host);

  const isInstagram = /(^|\.)instagram\.com$/.test(host);

  const out = {
    text: "",
    thumb: "",
    kind: isTikTok ? "tiktok" : isInstagram ? "instagram" : "social",
    finalUrl
  };

  // TIKTOK
  if (isTikTok) {
    const cleanUrl = finalUrl.split("?")[0];

    const candidates = [cleanUrl];

    // TikTok photo posts sometimes work through the video URL format.
    if (/\/photo\//.test(cleanUrl)) {
      candidates.push(
        cleanUrl.replace("/photo/", "/video/")
      );
    }

    for (const candidate of [...new Set(candidates)]) {
      try {
        const response = await get(
          "https://www.tiktok.com/oembed?url=" +
          encodeURIComponent(candidate),
          {
            headers: {
              "User-Agent": UA,
              "Accept": "application/json"
            }
          }
        );

        if (!response.ok) continue;

        const data = await response.json();

        // Accept HTML embed responses even when title is missing.
        const embedText = strip(data.html || "");

        out.text = [
          data.title,
          data.description,
          embedText
        ].filter(Boolean).join("\n");

        out.thumb = data.thumbnail_url || "";

        if (out.text || out.thumb) break;
      } catch {}
    }
  }

  // INSTAGRAM
  if (isInstagram) {
    try {
      const endpoint =
        "https://graph.facebook.com/v27.0/instagram_oembed" +
        "?omitscript=true&url=" +
        encodeURIComponent(finalUrl);

      const response = await get(endpoint, {
        headers: {
          "User-Agent": UA,
          "Accept": "application/json"
        }
      });

      if (response.ok) {
        const data = await response.json();

        const embedText = strip(data.html || "");

        out.text = [
          data.title,
          data.description,
          embedText
        ].filter(Boolean).join("\n");

        out.thumb = data.thumbnail_url || "";
      }
    } catch {}
  }

  // FALLBACK: PUBLIC POST METADATA
  const page = await readPublicPage(finalUrl);

  if (page.text && page.text.length > out.text.length) {
    out.text = page.text;
  }

  out.thumb ||= page.thumb;
  out.text = out.text.trim();

  return out.text || out.thumb
    ? out
    : { ...out, inaccessible: true };
}

async function resolve(url) {
  let current = url;

  for (
    let i = 0;
    i < 5 && !POST.test(current);
    i++
  ) {
    const response = await get(current, {
      redirect: "manual",
      headers: { "User-Agent": UA }
    });

    try {
      await response.body?.cancel();
    } catch {}

    const location = response.headers.get("location");

    if (
      response.status < 300 ||
      response.status >= 400 ||
      !location
    ) break;

    current = new URL(location, current).href;
  }

  return current;
}

async function readLink(url) {
  let host = "";

  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }

  const result = {
    text: "",
    thumb: "",
    kind: "social"
  };

  try {
    if (/(^|\.)tiktok\.com$/.test(host)) {
      const finalUrl = (await resolve(url).catch(() => url))
        .split("?")[0];

      result.kind = /\/photo\//.test(finalUrl)
        ? "tiktok-photo"
        : "tiktok-video";

      const oembed = async (link) => {
        const response = await get(
          "https://www.tiktok.com/oembed?url=" +
          encodeURIComponent(link)
        );

        return response.ok ? response.json() : null;
      };

      const links = new Set([
        finalUrl.replace("/photo/", "/video/"),
        url,
        finalUrl
      ]);

      for (const link of links) {
        const data = await oembed(link).catch(() => null);

        if (data && (data.title || data.thumbnail_url)) {
          result.text = [
            data.title,
            data.author_name && "Creator: " + data.author_name
          ].filter(Boolean).join("\n");

          result.thumb = data.thumbnail_url || "";
          break;
        }
      }
    } else if (/(^|\.)instagram\.com$/.test(host)) {
      result.kind = "instagram";

      try {
        const response = await get(
          `https://graph.facebook.com/v25.0/instagram_oembed?url=${encodeURIComponent(url)}`
        );

        if (response.ok) {
          const data = await response.json();

          result.text = [
            data.title,
            data.author_name && "Creator: " + data.author_name,
            strip(data.html || "")
          ].filter(Boolean).join("\n");

          result.thumb = data.thumbnail_url || "";
        }
      } catch {}

      if (result.text.length < 60) {
        try {
          const response = await get(url, {
            headers: { "User-Agent": FB_UA }
          });

          const html = await response.text();

          result.text += "\n" + [
            meta(html, "og:title"),
            meta(html, "og:description")
          ].filter(Boolean).join("\n");

          result.thumb ||= meta(html, "og:image");
        } catch {}
      }

      if (
        /log in to instagram|create an account|sign up/i.test(result.text) &&
        result.text.length < 250
      ) {
        result.text = "";
      }
    }
  } catch {}

  result.text = result.text.trim();

  return result.text || result.thumb ? result : null;
}

async function fetchImage(url) {
  try {
    const response = await get(url);
    const type = response.headers.get("content-type") || "";

    if (!response.ok || !type.startsWith("image/")) {
      return null;
    }

    const buffer = Buffer.from(await response.arrayBuffer());

    return buffer.length < 2000000
      ? {
          mime_type: type.split(";")[0],
          data: buffer.toString("base64")
        }
      : null;
  } catch {
    return null;
  }
}

let cachedModel;

async function pickModel(key) {
  if (process.env.GEMINI_MODEL) {
    return process.env.GEMINI_MODEL;
  }

  if (cachedModel) return cachedModel;

  try {
    const response = await fetch(
      `${API}/models?pageSize=200`,
      {
        headers: { "x-goog-api-key": key }
      }
    );

    const data = await response.json();

    const models = (data.models || [])
      .filter(model =>
        /^models\/gemini-[\d.]+-flash$/.test(model.name) &&
        (model.supportedGenerationMethods || [])
          .includes("generateContent")
      )
      .map(model => model.name.slice(7))
      .sort((a, b) =>
        parseFloat(b.slice(7)) - parseFloat(a.slice(7))
      );

    cachedModel = models[0];
  } catch {}

  return cachedModel || "gemini-2.5-flash";
}

async function enrichPlace(item, key) {
  if (!key || item.contentType !== "place" || !item.name) {
    return item;
  }

  try {
    const response = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask": [
            "places.id",
            "places.displayName",
            "places.formattedAddress",
            "places.rating",
            "places.userRatingCount",
            "places.priceLevel",
            "places.websiteUri",
            "places.nationalPhoneNumber",
            "places.regularOpeningHours.weekdayDescriptions",
            "places.reviews.text",
            "places.reviews.rating",
            "places.reviews.authorAttribution",
            "places.googleMapsUri"
          ].join(",")
        },
        body: JSON.stringify({
          textQuery: [
            item.name,
            item.area,
            item.city
          ].filter(Boolean).join(", "),
          maxResultCount: 1
        })
      }
    );

    if (!response.ok) return item;

    const data = await response.json();
    const place = data.places?.[0];

    if (!place) return item;

    const normalise = value =>
      String(value || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const sourceName = normalise(item.name);
    const matchedName = normalise(place.displayName?.text);

    if (
      !sourceName ||
      !matchedName ||
      !(
        sourceName === matchedName ||
        sourceName.includes(matchedName) ||
        matchedName.includes(sourceName)
      )
    ) {
      return item;
    }

    return {
      ...item,
      placeId: place.id || "",
      name: place.displayName?.text || item.name,
      address: place.formattedAddress || item.address,
      rating: typeof place.rating === "number"
        ? place.rating
        : null,
      ratingCount: place.userRatingCount || null,
      priceLevel: place.priceLevel || "",
      website: place.websiteUri || "",
      phone: place.nationalPhoneNumber || "",
      openingHours:
        place.regularOpeningHours?.weekdayDescriptions || [],
      googleMapsUrl: place.googleMapsUri || "",
      reviews: (place.reviews || [])
        .slice(0, 3)
        .map(review => ({
          text: clean(review.text?.text, 240),
          rating: review.rating || null,
          author:
            review.authorAttribution?.displayName || ""
        }))
        .filter(review => review.text)
    };
  } catch {
    return item;
  }
}

export default async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY;

  // API health check
  if (req.method === "GET") {
    return res.status(200).json({
      ok: true,
      hasKey: !!key,
      model: key ? await pickModel(key) : null,
      placesEnrichment: !!process.env.GOOGLE_PLACES_API_KEY
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "POST only"
    });
  }

  if (!key) {
    return res.status(500).json({
      error:
        "Missing GEMINI_API_KEY. Add it in Vercel Environment Variables and redeploy."
    });
  }

  const body = req.body || {};
  const text = clean(body.text, 8000);
  const images = Array.isArray(body.images)
    ? body.images.slice(0, 8)
    : [];

  if (!text && !images.length) {
    return res.status(400).json({
      error: "Add a link, caption, screenshot or video frames first."
    });
  }

  const link = text.match(/https?:\/\/[^\s]+/)?.[0];
  const fetched = link
    ? await readLink(link)
    : null;

  const ownText = text
    .replace(/https?:\/\/[^\s]+/g, "")
    .trim();

  if (!images.length && !ownText && !fetched) {
    return res.status(200).json({
      items: [],
      message:
        "We couldn't access that post. Upload screenshots or video frames, or paste its caption."
    });
  }

  const sourceText = (
    ownText +
    (fetched?.text
      ? "\n\nPublic post metadata:\n" + fetched.text
      : "")
  ).slice(0, 8000);

  const parts = [
    { text: PROMPT + sourceText }
  ];

  let imageCount = 0;

  for (const value of images) {
    const match = String(value).match(
      /^data:(image\/[\w+.-]+);base64,([\s\S]+)$/
    );

    if (match && match[2].length < 2700000) {
      parts.push({
        inline_data: {
          mime_type: match[1],
          data: match[2]
        }
      });

      imageCount++;
    }
  }

  if (!images.length && fetched?.thumb) {
    const image = await fetchImage(fetched.thumb);

    if (image) {
      parts.push({ inline_data: image });
      imageCount++;
    }
  }

  try {
    const model = await pickModel(key);

    const response = await fetch(
      `${API}/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: schema,
            temperature: 0.2
          }
        })
      }
    );

    const raw = await response.text();

    if (!response.ok) {
      console.error("Gemini error", model, response.status, raw.slice(0, 500));

      return res.status(502).json({
        error: `Gemini ${response.status} (${model})`,
        detail: raw.slice(0, 300)
      });
    }

    const result = JSON.parse(raw);

    const output = (
      result.candidates?.[0]?.content?.parts || []
    )
      .map(part => part.text || "")
      .join("");

    const parsed = output
      ? JSON.parse(output)
      : { items: [] };

    const seen = new Set();

    let items = (
      Array.isArray(parsed.items)
        ? parsed.items
        : []
    )
      .slice(0, 20)
      .map(item => {
        const contentType = [
          "place", "study", "recipe", "travel",
          "fashion", "fitness", "idea", "other"
        ].includes(item.contentType)
          ? item.contentType
          : "other";

        const category = CATEGORIES.includes(item.category)
          ? item.category
          : contentType === "study"
            ? "Study"
            : "Other";

        return {
          ...item,
          name: clean(item.name, 100),
          category,
          contentType,
          area: clean(item.area, 100),
          city: clean(item.city, 100),
          address: clean(item.address, 200),
          summary: clean(item.summary, 600),
          mustTry: (Array.isArray(item.mustTry) ? item.mustTry : [])
            .slice(0, 8)
            .map(value => clean(value, 100)),
          popularItems: (Array.isArray(item.popularItems) ? item.popularItems : [])
            .slice(0, 8)
            .map(value => clean(value, 100)),
          atmosphere: clean(item.atmosphere, 300),
          priceRange: clean(item.priceRange, 100),
          subject: clean(item.subject, 100),
          topic: clean(item.topic, 150),
          keyPoints: (Array.isArray(item.keyPoints) ? item.keyPoints : [])
            .slice(0, 12)
            .map(value => clean(value, 400)),
          definitions: (Array.isArray(item.definitions) ? item.definitions : [])
            .slice(0, 12)
            .map(value => ({
              term: clean(value.term, 100),
              meaning: clean(value.meaning, 500)
            })),
          flashcards: (Array.isArray(item.flashcards) ? item.flashcards : [])
            .slice(0, 5)
            .map(value => ({
              question: clean(value.question, 300),
              answer: clean(value.answer, 500)
            })),
          ingredients: (Array.isArray(item.ingredients) ? item.ingredients : [])
            .slice(0, 20)
            .map(value => clean(value, 200)),
          steps: (Array.isArray(item.steps) ? item.steps : [])
            .slice(0, 20)
            .map(value => clean(value, 500)),
          tags: (Array.isArray(item.tags) ? item.tags : [])
            .slice(0, 8)
            .map(value => clean(value, 60)),
          evidence: clean(item.evidence, 300),
          sourceUrl: link || "",
          rating: null,
          ratingCount: null,
          priceLevel: "",
          openingHours: [],
          reviews: []
        };
      })
      .filter(item => {
        const id =
          item.contentType + ":" + item.name.toLowerCase();

        if (!item.name || seen.has(id)) return false;

        seen.add(id);
        return true;
      });

    const placesKey = process.env.GOOGLE_PLACES_API_KEY;

    let enriched = 0;

    items = await Promise.all(
      items.map(item => {
        if (
          item.contentType !== "place" ||
          enriched >= 8
        ) {
          return item;
        }

        enriched++;
        return enrichPlace(item, placesKey);
      })
    );

    return res.status(200).json({
      items,
      source: {
        url: link || "",
        kind: fetched?.kind || "upload",
        framesAnalysed: imageCount
      },
      note:
        fetched?.kind === "tiktok-photo" && !images.length
          ? "Only the public caption and cover image were accessible. Add screenshots of the remaining carousel slides for complete extraction."
          : !images.length && fetched
            ? "Only public post metadata and its thumbnail were accessible. For video scenes or on-screen text, add screenshots or upload the video from your device."
            : ""
    });

  } catch (error) {
    console.error(error);

    return res.status(502).json({
      error: "Could not process the content",
      detail: clean(error.message, 200)
    });
  }
}
