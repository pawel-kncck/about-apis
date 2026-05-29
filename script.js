/* =============================================================
   API vs Web UI — interactive demo
   A tiny faked "server" runs in the browser so the site is fully
   serverless. The SAME data drives both the rendered UI (for humans)
   and the raw JSON response (for machines).
   ============================================================= */

// ---- The "database" + faked server ------------------------------------
const DB = {
  user: {
    id: 42,
    name: "Ada Lovelace",
    handle: "@ada",
    role: "Premium member",
    email: "ada@example.com",
    joined: "2021-03-14",
    orders: 27,
    active: true,
  },
  products: [
    { id: 1, name: "Mechanical Keyboard", emoji: "⌨️", price: 89.0, inStock: true },
    { id: 2, name: "USB-C Hub", emoji: "🔌", price: 34.5, inStock: true },
    { id: 3, name: "Desk Mat", emoji: "🟫", price: 19.99, inStock: false },
    { id: 4, name: "Webcam 1080p", emoji: "📷", price: 59.0, inStock: true },
  ],
};

// Each endpoint returns: the HTTP request text, the response (status +
// JSON object), and a renderer that paints the equivalent web UI.
const ENDPOINTS = {
  getUser: {
    url: "shop.example.com/account",
    request: [
      "GET /users/42 HTTP/1.1",
      "Host: api.example.com",
      "Accept: application/json",
      "Authorization: Bearer ••••••",
    ].join("\n"),
    build() {
      return { status: 200, statusText: "OK", data: DB.user };
    },
    render(data) {
      const initials = data.name.split(" ").map((p) => p[0]).join("");
      return `
        <div class="profile-card fade-in">
          <div class="avatar">${initials}</div>
          <h3>${data.name}</h3>
          <p class="role">${data.handle} · ${data.role}</p>
          <div class="kv"><span>Email</span><span>${data.email}</span></div>
          <div class="kv"><span>Member since</span><span>${data.joined}</span></div>
          <div class="kv"><span>Orders placed</span><span>${data.orders}</span></div>
          <div class="kv"><span>Status</span><span class="badge">${data.active ? "Active" : "Inactive"}</span></div>
        </div>`;
    },
  },

  listProducts: {
    url: "shop.example.com/products",
    request: [
      "GET /products?inStock=true HTTP/1.1",
      "Host: api.example.com",
      "Accept: application/json",
    ].join("\n"),
    build() {
      const data = DB.products.filter((p) => p.inStock);
      return { status: 200, statusText: "OK", data: { count: data.length, items: data } };
    },
    render(data) {
      const cards = data.items
        .map(
          (p) => `
        <div class="product">
          <div class="emoji">${p.emoji}</div>
          <h4>${p.name}</h4>
          <div class="price">$${p.price.toFixed(2)}</div>
          <div class="stock">${p.inStock ? "In stock" : "Sold out"}</div>
        </div>`
        )
        .join("");
      return `<div class="product-grid fade-in">${cards}</div>`;
    },
  },

  createOrder: {
    url: "shop.example.com/checkout",
    request: [
      "POST /orders HTTP/1.1",
      "Host: api.example.com",
      "Content-Type: application/json",
      "Authorization: Bearer ••••••",
      "",
      JSON.stringify({ productId: 1, quantity: 2 }, null, 2),
    ].join("\n"),
    build() {
      const product = DB.products[0];
      const quantity = 2;
      const data = {
        orderId: "ord_8f3a91",
        productId: product.id,
        product: product.name,
        quantity,
        total: +(product.price * quantity).toFixed(2),
        currency: "USD",
        status: "confirmed",
      };
      return { status: 201, statusText: "Created", data };
    },
    render(data) {
      return `
        <div class="order-confirm fade-in">
          <div class="check">✓</div>
          <h3>Order confirmed!</h3>
          <p class="muted">Order ${data.orderId}</p>
          <div class="receipt">
            <div class="kv"><span>Item</span><span>${data.product}</span></div>
            <div class="kv"><span>Quantity</span><span>${data.quantity}</span></div>
            <div class="kv"><span>Total</span><span>$${data.total.toFixed(2)} ${data.currency}</span></div>
            <div class="kv"><span>Status</span><span class="badge">${data.status}</span></div>
          </div>
        </div>`;
    },
  },
};

// ---- Tiny JSON syntax highlighter -------------------------------------
function highlightJSON(obj) {
  const json = JSON.stringify(obj, null, 2);
  return json
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(
      /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g,
      (match) => {
        let cls = "j-num";
        if (/^"/.test(match)) {
          cls = /:$/.test(match) ? "j-key" : "j-str";
        } else if (/true|false|null/.test(match)) {
          cls = "j-bool";
        }
        return `<span class="${cls}">${match}</span>`;
      }
    );
}

// ---- DOM refs ----------------------------------------------------------
const els = {
  endpoints: document.querySelectorAll(".endpoint"),
  sendBtn: document.getElementById("send-btn"),
  packet: document.getElementById("packet"),
  latency: document.getElementById("latency"),
  uiUrl: document.getElementById("ui-url"),
  uiBody: document.getElementById("ui-body"),
  apiRequest: document.getElementById("api-request"),
  apiResponse: document.getElementById("api-response"),
  statusPill: document.getElementById("status-pill"),
};

let current = "getUser";
let inFlight = false;

// Show the request preview as soon as an endpoint is selected.
function previewEndpoint(key) {
  const ep = ENDPOINTS[key];
  els.uiUrl.textContent = ep.url;
  els.apiRequest.textContent = ep.request;
  els.apiResponse.innerHTML = `<span class="muted">// press “Send request” to fetch</span>`;
  els.statusPill.className = "status-pill";
  els.statusPill.textContent = "";
  els.uiBody.innerHTML = `<div class="placeholder">Press <strong>Send request</strong> to load the page.</div>`;
  els.latency.textContent = "";
}

function selectEndpoint(key) {
  current = key;
  els.endpoints.forEach((b) => {
    const active = b.dataset.endpoint === key;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  previewEndpoint(key);
}

// Fire the request: animate packet down, "process", animate back, render.
function send() {
  if (inFlight) return;
  inFlight = true;
  els.sendBtn.disabled = true;
  const ep = ENDPOINTS[current];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  els.uiBody.innerHTML = `<div class="placeholder">Loading…</div>`;
  els.apiResponse.innerHTML = `<span class="muted">// waiting for response…</span>`;
  els.statusPill.className = "status-pill";
  els.statusPill.textContent = "";

  const animate = (cls, delay) =>
    new Promise((resolve) => {
      if (reduced) return resolve();
      els.packet.className = "packet";
      void els.packet.offsetWidth; // restart animation
      els.packet.classList.add(cls);
      setTimeout(resolve, delay);
    });

  const t0 = performance.now();

  animate("go", 560)
    .then(() => new Promise((r) => setTimeout(r, reduced ? 0 : 180))) // server "thinks"
    .then(() => animate("back", 560))
    .then(() => {
      const result = ep.build();
      // API side: show status + highlighted JSON
      els.statusPill.textContent = `${result.status} ${result.statusText}`;
      els.statusPill.classList.add(result.status === 201 ? "created" : "ok");
      els.apiResponse.innerHTML = highlightJSON(result.data);
      // UI side: render the human view from the same data
      els.uiBody.innerHTML = ep.render(result.data);
      const ms = Math.round(performance.now() - t0);
      els.latency.textContent = `↩ ${result.status} · ${ms} ms`;
      inFlight = false;
      els.sendBtn.disabled = false;
    });
}

// ---- Wire up -----------------------------------------------------------
els.endpoints.forEach((btn) =>
  btn.addEventListener("click", () => selectEndpoint(btn.dataset.endpoint))
);
els.sendBtn.addEventListener("click", send);

// Flip cards: support tap/keyboard on touch devices.
document.querySelectorAll(".flip-card").forEach((card) => {
  card.addEventListener("click", () => card.classList.toggle("flipped"));
});

// Initial state
selectEndpoint("getUser");
