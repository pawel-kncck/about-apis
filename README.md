# API vs Web UI — an interactive visualization

A small, **serverless** website that explains how **APIs** work compared to a
**web UI**. The same data is shown two ways at once:

- 👤 **Web UI** — rendered into buttons, cards and profiles for *humans*.
- ⚙️ **API** — the raw HTTP request and JSON response for *machines*.

Press **Send request** and watch a single request travel from client to
server and back, lighting up both worlds simultaneously.

## Why "serverless"?

There is no backend. A tiny faked "server" lives in `script.js` and answers
requests right in the browser, so the whole thing is just three static files:

```
index.html   — structure & content
styles.css   — dark, responsive theme + animations
script.js    — mock server, JSON highlighting, packet animation
```

That means you can host it anywhere that serves static files (GitHub Pages,
Netlify, Vercel, S3, Cloudflare Pages, …) with zero server code.

## Run it locally

Just open the file:

```bash
open index.html        # macOS
xdg-open index.html    # Linux
```

Or serve it (so relative paths behave exactly like in production):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## What it teaches

- A request = **method + path + headers (+ body)**.
- A response = **status code + data** (JSON for APIs, HTML for pages).
- The browser does the extra step of **rendering** data into pixels.
- The same endpoint can power many UIs — web, mobile, scripts, other services.

## Customizing

Add or change endpoints in the `ENDPOINTS` map in `script.js`. Each one
defines its `request` text, a `build()` that returns the response, and a
`render()` that paints the equivalent web UI from that same response data.
