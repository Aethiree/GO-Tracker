// GO Tracker relay: a Cloudflare Worker that forwards the app's requests to the
// Metrolinx GO Open Data API and adds the CORS header browsers need.
// (Metrolinx doesn't send that header, so a web page can't call it directly.)
//
// Deploy: Cloudflare dashboard → Workers & Pages → Create → "Hello World" worker →
// Edit code → replace everything with this file → Deploy. Copy the *.workers.dev URL
// into the app (⚙ Relay button), or into RELAY_URL in index.html.
//
// Optional: add a secret named METROLINX_KEY (Settings → Variables and Secrets) to use
// your own Metrolinx key for every request instead of the key the app sends.

export default {
  async fetch(req, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Max-Age": "86400",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "GET") return new Response("GET only", { status: 405, headers: cors });

    const u = new URL(req.url);
    if (!u.pathname.startsWith("/OpenDataAPI/api/V1/")) {
      return new Response("GO Tracker relay is running.", { status: 200, headers: cors });
    }
    const target = new URL("https://api.openmetrolinx.com" + u.pathname + u.search);
    target.searchParams.delete("_t");
    if (env.METROLINX_KEY) target.searchParams.set("key", env.METROLINX_KEY);

    try {
      const r = await fetch(target.toString(), {
        headers: { Accept: "application/json" },
        cf: { cacheTtl: 0, cacheEverything: false },
      });
      const h = new Headers(cors);
      h.set("Content-Type", r.headers.get("Content-Type") || "application/json");
      h.set("Cache-Control", "no-store");
      return new Response(r.body, { status: r.status, headers: h });
    } catch (e) {
      return new Response(JSON.stringify({ error: "relay could not reach Metrolinx" }), {
        status: 502,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }
  },
};
