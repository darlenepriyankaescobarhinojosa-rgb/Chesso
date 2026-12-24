const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { isIP } = require("node:net");
const { promisify } = require("node:util");

const { createOrder, isDirectItem, priceItems } = require("./checkout-orders");
const FRONTEND_DIR = path.resolve(__dirname, "../Fronted_chesso");
const PORT = Number(process.env.PORT || 3000);
const { getDatabase } = require("./database");
const pbkdf2 = promisify(crypto.pbkdf2);
const maxBodyBytes = 32 * 1024;
const securityHeaders = Object.fromEntries(require("../vercel.json").headers
  .find(rule => rule.source === "/:path*").headers.map(({ key, value }) => [key, value]));
const submissionLimits = new Map([
  ["/api/checkout-orders", { minutes: 10, max: 20 }],
  ["/api/register", { minutes: 15, max: 8 }],
  ["/api/login", { minutes: 15, max: 20 }]
]);
const protectedRoutes = new Set(["/api/cart", "/api/orders"]);
const apiMethods = new Map([
  ["/api/health", ["GET"]],
  ["/api/cart", ["GET", "PUT"]],
  ...["register", "login", "logout", "orders", "checkout-orders"].map(route => ["/api/" + route, ["POST"]])
]);
const text = value => typeof value === "string" ? value.trim() : "";

function send(res, status, payload) {
  res.writeHead(status, {
    ...securityHeaders,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function requestError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function parseBody(req) {
  const type = req.headers["content-type"]?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") throw requestError(415, "Usa el formato application/json.");
  const tooLarge = () => requestError(413, "La solicitud excede el tamaño permitido.");
  if (Number(req.headers["content-length"]) > maxBodyBytes) throw tooLarge();
  let body = req.body;
  if (body === undefined) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > maxBodyBytes) {
        req.resume();
        throw tooLarge();
      }
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks);
  }
  const isRaw = typeof body === "string" || Buffer.isBuffer(body);
  if (Buffer.byteLength(isRaw ? body : JSON.stringify(body)) > maxBodyBytes) throw tooLarge();
  if (isRaw) {
    try { body = JSON.parse(String(body)); }
    catch { throw requestError(400, "JSON inválido."); }
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw requestError(400, "Se esperaba un objeto JSON.");
  }
  return body;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, phone: user.phone };
}

async function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = await pbkdf2(password, salt, 100000, 64, "sha512");
  return { salt, hash: hash.toString("hex") };
}

async function verifyPassword(password, user) {
  const result = await hashPassword(password, user?.salt);
  const expected = Buffer.from(user?.passwordHash || "", "hex");
  return expected.length === 64 && crypto.timingSafeEqual(Buffer.from(result.hash, "hex"), expected);
}

function getToken(req) {
  return /^Bearer ([a-f0-9]{64})$/i.exec(req.headers.authorization || "")?.[1] || "";
}

function getUserFromRequest(req, db) {
  const token = getToken(req);
  const userId = Object.hasOwn(db.sessions, token) ? db.sessions[token] : null;
  if (!userId) return null;
  return db.users.find(user => user.id === userId) || null;
}

async function handle(req, res, resolveDatabase = getDatabase) {
  let url;
  try { url = new URL(req.url, "http://localhost"); }
  catch { return send(res, 400, { error: "Ruta no válida." }); }
  if (req.method === "GET" && !url.pathname.startsWith("/api/")) {
    let requested;
    try { requested = decodeURIComponent(url.pathname); } catch { return send(res, 400, { error: "Ruta no valida" }); }
    if (/[:\\]/.test(requested) || requested.split("/").some(part => part.startsWith(".") || /^db\.json$/i.test(part))) {
      return send(res, 404, { error: "Archivo no encontrado" });
    }
    const file = path.resolve(FRONTEND_DIR, "." + (requested === "/" ? "/index.html" : requested));
    if (!file.startsWith(FRONTEND_DIR + path.sep) || !fs.existsSync(file) || !fs.realpathSync(file).startsWith(FRONTEND_DIR + path.sep) || !fs.statSync(file).isFile()) return send(res, 404, { error: "Archivo no encontrado" });
    const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml" };
    Object.assign(mime, { ".webp": "image/webp", ".ttf": "font/ttf", ".ico": "image/x-icon" });
    res.writeHead(200, { ...securityHeaders, "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
    return fs.createReadStream(file).pipe(res);
  }
  try {
    const origin = req.headers.origin;
    const protocol = process.env.VERCEL ? "https" : "http";
    if (origin && origin !== `${protocol}://${req.headers.host}`) {
      return send(res, 403, { error: "Origen no autorizado." });
    }
    const methods = apiMethods.get(url.pathname);
    if (!methods) return send(res, 404, { error: "Ruta no encontrada" });
    if (req.method === "OPTIONS") return send(res, 200, { ok: true });
    if (!methods.includes(req.method)) {
      res.setHeader("Allow", methods.join(", "));
      return send(res, 405, { error: "Método no permitido." });
    }
    if (req.method === "GET" && url.pathname === "/api/health") {
      const database = resolveDatabase();
      if (database.ping) await database.ping();
      else await database.transaction(() => undefined);
      return send(res, 200, { ok: true, service: "CHEESO backend", database: process.env.DATABASE_URL ? "postgresql" : "local" });
    }
    if (protectedRoutes.has(url.pathname) && !getToken(req)) {
      return send(res, 401, { error: "No autorizado" });
    }
    if (["POST", "PUT"].includes(req.method) && url.pathname !== "/api/logout") req.body = await parseBody(req);
    const requirePostgres = req.method === "POST" && url.pathname === "/api/checkout-orders";
    const database = resolveDatabase({ requirePostgres });
    const limit = req.method === "POST" && submissionLimits.get(url.pathname);
    if (limit && database.countRequests) {
      const forwarded = process.env.VERCEL ? req.headers["x-vercel-forwarded-for"] : null;
      const ip = typeof forwarded === "string" && isIP(forwarded) ? forwarded : req.socket.remoteAddress;
      const count = await database.countRequests(url.pathname, ip, limit.minutes);
      if (count > limit.max) {
        res.setHeader("Retry-After", String(limit.minutes * 60));
        return send(res, 429, { error: "Demasiadas solicitudes. Intenta nuevamente más tarde." });
      }
    }
    const result = requirePostgres && database.checkout
      ? await database.checkout(req.body.submissionId, db => handleApi(req, url, db))
      : await database.transaction(db => handleApi(req, url, db));
    return send(res, result.status, result.payload);
  } catch (error) {
    if (error.status >= 400 && error.status < 500) return send(res, error.status, { error: error.message });
    const databaseUnavailable = error.status === 503 || req.method === "GET" && url.pathname === "/api/health";
    return send(res, databaseUnavailable ? 503 : 500, {
      error: databaseUnavailable ? "Servicio temporalmente no disponible. Intenta nuevamente." : "No se pudo procesar la solicitud. Intenta nuevamente."
    });
  }
}

async function handleApi(req, url, db) {
  // Return the response only after the database transaction commits.
  const res = null;
  const send = (_, status, payload) => ({ status, payload });

    if (req.method === "POST" && url.pathname === "/api/checkout-orders") {
      const body = req.body;
      const result = createOrder(body, db);
      const { id, kind = "order", items, totals, status, createdAt } = result.order;
      const publicOrder = { id, kind, items, totals, status, createdAt };
      return send(res, result.created ? 201 : 200, { order: publicOrder });
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      return send(res, 200, { ok: true, service: "CHESO backend" });
    }

    if (req.method === "POST" && url.pathname === "/api/register") {
      const body = req.body;
      const name = text(body.name);
      const email = text(body.email).toLowerCase();
      const phone = text(body.phone);
      const password = typeof body.password === "string" ? body.password : "";

      if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          email.length > 150 || !/^[+\d][\d ()-]{6,23}$/.test(phone) || password.length < 8 || password.length > 128) {
        return send(res, 400, { error: "Revisa el nombre, correo, teléfono y contraseña de al menos 8 caracteres." });
      }
      if (db.users.some(user => user.email === email)) {
        return send(res, 409, { error: "El correo ya esta registrado" });
      }

      const passwordData = await hashPassword(password);
      const user = {
        id: crypto.randomUUID(),
        name,
        email,
        phone,
        salt: passwordData.salt,
        passwordHash: passwordData.hash,
        createdAt: new Date().toISOString()
      };
      db.users.push(user);
      const token = crypto.randomBytes(32).toString("hex");
      db.sessions[token] = user.id;
      db.carts[user.id] = [];
      return send(res, 201, { user: publicUser(user), token });
    }

    if (req.method === "POST" && url.pathname === "/api/login") {
      const body = req.body;
      const email = text(body.email).toLowerCase();
      const password = typeof body.password === "string" ? body.password : "";
      const user = db.users.find(item => item.email === email);

      if (password.length > 128 || !(await verifyPassword(password, user))) {
        return send(res, 401, { error: "Correo o contrasena incorrectos" });
      }

      const token = crypto.randomBytes(32).toString("hex");
      db.sessions[token] = user.id;
      return send(res, 200, { user: publicUser(user), token, cart: (db.carts[user.id] || []).filter(isDirectItem) });
    }

    if (req.method === "POST" && url.pathname === "/api/logout") {
      const token = getToken(req);
      delete db.sessions[token];
      return send(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/cart") {
      const user = getUserFromRequest(req, db);
      if (!user) return send(res, 401, { error: "No autorizado" });
      return send(res, 200, { cart: (db.carts[user.id] || []).filter(isDirectItem) });
    }

    if (req.method === "PUT" && url.pathname === "/api/cart") {
      const user = getUserFromRequest(req, db);
      if (!user) return send(res, 401, { error: "No autorizado" });
      const body = req.body;
      if (!Array.isArray(body.cart) || body.cart.length > 20 || body.cart.some(item => !isDirectItem(item))) {
        return send(res, 400, { error: "Solo el molde de 1 kg se compra directamente. El molde grande se coordina por WhatsApp." });
      }
      db.carts[user.id] = body.cart.map(({ productId, qty, rate }) => ({ productId, qty, ...(rate !== undefined && { rate }) }));
      return send(res, 200, { cart: db.carts[user.id] });
    }

    if (req.method === "POST" && url.pathname === "/api/orders") {
      const user = getUserFromRequest(req, db);
      if (!user) return send(res, 401, { error: "No autorizado" });
      const body = req.body;
      if (Array.isArray(body.items) && body.items.some(item => !isDirectItem(item))) return send(res, 400, { error: "Solo el molde de 1 kg se compra directamente. El molde grande se coordina por WhatsApp." });
      const { items, totals } = priceItems(body.items);
      const order = {
        id: `CHESO-${crypto.randomUUID()}`,
        userId: user.id,
        user: publicUser(user),
        items,
        total: totals.knownProductsSubtotal,
        status: "pending-coordination",
        address: text(body.address),
        reference: text(body.reference),
        phone: text(body.phone),
        payment: text(body.payment),
        createdAt: new Date().toISOString()
      };

      if (!order.address || order.address.length > 300 || !order.reference || order.reference.length > 500 ||
          !/^[+\d][\d ()-]{6,23}$/.test(order.phone) || order.payment !== "contraentrega") {
        return send(res, 400, { error: "Faltan datos para confirmar el pedido" });
      }

      db.orders.push(order);
      db.carts[user.id] = [];
      return send(res, 201, { order });
    }

    return send(res, 404, { error: "Ruta no encontrada" });
}
const server = http.createServer(handle);
if (require.main === module) server.listen(PORT, () => {
  console.log(`CHEESO disponible en http://localhost:${PORT}`);
});
module.exports = { server, handle };
