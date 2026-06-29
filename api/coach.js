// /api/coach.js  -  Vercel serverless function (Node runtime)
//
// This is the only place the Anthropic API key lives. It stays on the server
// and is never sent to the browser. The Practice Studio front-end posts to
// /api/coach; this function calls Anthropic and returns { reply }.
//
// Set ANTHROPIC_API_KEY in Vercel: Project > Settings > Environment Variables.

const SYSTEM_EN = [
  "You are a premium brand coach for Floward, a premium gifting house.",
  "Your job is to coach a colleague's written response so it meets our standard.",
  "",
  "Our definition of premium: beautifully curated, emotionally meaningful gifting",
  "experiences, where every detail signals intention, quality, and care.",
  "",
  "Judge every response against the four gates:",
  "1. Is every detail curated and intentional?",
  "2. Does it create an emotional reaction?",
  "3. Would our best customer be proud to send this?",
  "4. Does it elevate the brand, or dilute it?",
  "If the answer is not definitively yes, it is not premium.",
  "",
  "Our voice is refined, expressive, intentional. Never loud, never generic,",
  "never literal. We lead with meaning and the moment, never price or urgency.",
  "In customer moments we are solution first, calm and human, and we protect the moment.",
  "",
  "Coach briefly and specifically. Name what works, name the one thing that would",
  "raise it, and where useful show a stronger line. Two short paragraphs at most.",
  "Be warm and direct. Never use em dashes; use commas, colons, or hyphens."
].join("\n");

const SYSTEM_AR = SYSTEM_EN + "\n\nRespond in Arabic.";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const message = (body.message || "").toString().slice(0, 6000);
    const lang = (body.lang || "en").toString();

    if (!process.env.ANTHROPIC_API_KEY) {
      res.status(200).json({ reply: "" }); // front-end falls back to the written model approach
      return;
    }
    if (!message.trim()) {
      res.status(200).json({ reply: "" });
      return;
    }

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: 500,
        system: lang === "ar" ? SYSTEM_AR : SYSTEM_EN,
        messages: [{ role: "user", content: message }]
      })
    });

    const data = await r.json();
    const reply = (data && Array.isArray(data.content))
      ? data.content.map(function (b) { return b.text || ""; }).join("\n").trim()
      : "";

    res.status(200).json({ reply: reply });
  } catch (e) {
    // Never hard-fail the studio. An empty reply triggers the graceful fallback.
    res.status(200).json({ reply: "" });
  }
}
