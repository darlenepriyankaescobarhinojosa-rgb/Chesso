const crypto = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');
const ubigeo = require('../Fronted_chesso/data/ubigeo.js');

const rates = Object.freeze({ minorista: 21, mayorista: 18 });
const catalog = Object.freeze({
  'queso-1kg': { name: 'Molde de 1 kg', weightKg: 1 },
  'queso-grande': { name: 'Molde grande', weightKg: null }
});

class CheckoutError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const field = value => typeof value === 'string' ? value.trim() : '';
const selectedRate = item => item.rate ?? 'minorista';

function isCatalogItem(item) {
  return Boolean(item && Object.hasOwn(catalog, item.productId) &&
    Object.hasOwn(rates, selectedRate(item)) && Number.isSafeInteger(item.qty) &&
    item.qty > 0 && item.qty <= 999);
}

const isDirectItem = item => isCatalogItem(item) && item.productId === 'queso-1kg';

function priceItems(input) {
  if (!Array.isArray(input) || !input.length || input.length > 20) {
    throw new CheckoutError('Agrega productos antes de registrar tu solicitud.');
  }

  const lines = new Map();
  for (const item of input) {
    if (!isCatalogItem(item)) throw new CheckoutError('Producto, modalidad o cantidad no válidos.');
    const { productId } = item;
    const rate = selectedRate(item);
    const key = productId + ':' + rate;
    const qty = (lines.get(key)?.qty || 0) + item.qty;
    const pricePerKg = rates[rate];
    if (qty > 999) throw new CheckoutError('Cantidad no válida.');
    const { name, weightKg } = catalog[productId];
    const price = weightKg === null ? null : pricePerKg * weightKg;
    lines.set(key, { productId, name, rate, qty, weightKg, pricePerKg, price });
  }

  const items = [...lines.keys()].sort().map(key => lines.get(key));
  const hasVariableWeight = items.some(item => item.weightKg === null);
  if (hasVariableWeight && items.some(isDirectItem)) {
    throw new CheckoutError('Registra el molde grande como una cotización separada.');
  }
  const subtotal = items.reduce((sum, item) => sum + (item.price ?? 0) * item.qty, 0);
  if (!Number.isSafeInteger(subtotal)) throw new CheckoutError('Importe no válido.');
  return {
    kind: hasVariableWeight ? 'quote' : 'order',
    items,
    totals: { knownProductsSubtotal: hasVariableWeight ? null : subtotal, shipping: null, finalTotal: null, hasVariableWeight }
  };
}

function normalize(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new CheckoutError('Datos del pedido no válidos.');
  const raw = body.customer || {};
  const name = field(raw.name);
  const email = field(raw.email).toLowerCase();
  const phone = field(raw.phone).replace(/[\s()-]/g, '').replace(/^\+?51(?=9\d{8}$)/, '');
  if (name.length < 3 || name.length > 100) throw new CheckoutError('Ingresa tu nombre completo.');
  if (!/^9\d{8}$/.test(phone)) throw new CheckoutError('Ingresa un celular peruano de 9 dígitos que empiece por 9.');
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150)) {
    throw new CheckoutError('Ingresa un correo electrónico válido.');
  }

  const rawAddress = body.delivery || {};
  const districtCode = field(rawAddress.districtCode);
  const department = ubigeo.find(entry => entry.code === districtCode.slice(0, 2));
  const province = department?.provinces.find(entry => entry.code === districtCode.slice(0, 4));
  const district = province?.districts.find(entry => entry.code === districtCode);
  if (!district ||
      (rawAddress.departmentCode !== undefined && rawAddress.departmentCode !== department.code) ||
      (rawAddress.provinceCode !== undefined && rawAddress.provinceCode !== province.code)) {
    throw new CheckoutError('Selecciona un distrito válido del Perú.');
  }

  const address = field(rawAddress.address);
  const reference = field(rawAddress.reference);
  if (address.length > 300 || reference.length > 500) throw new CheckoutError('Revisa la dirección o referencia.');
  if (body.payment !== undefined && body.payment !== 'contraentrega') {
    throw new CheckoutError('El método disponible es pago contraentrega.');
  }
  const submissionId = field(body.submissionId);
  if (!/^[a-zA-Z0-9-]{16,80}$/.test(submissionId)) throw new CheckoutError('Identificador de pedido no válido.');

  const priced = priceItems(body.items);
  return {
    submissionId,
    customer: { name, phone, ...(email ? { email } : {}) },
    delivery: {
      country: 'PE', departmentCode: department.code, department: department.name,
      provinceCode: province.code, province: province.name, districtCode, district: district.name,
      ...(address ? { address } : {}), ...(reference ? { reference } : {})
    },
    payment: priced.kind === 'order' ? 'contraentrega' : null,
    ...priced
  };
}

// Compare the customer's selection independently of prices and historical order formats.
function orderIntent(order) {
  const { customer, delivery } = order;
  return {
    customer,
    districtCode: delivery.districtCode,
    address: delivery.address,
    reference: delivery.reference,
    items: order.items.map(item => [item.productId, selectedRate(item), item.qty])
  };
}

function createOrder(body, db) {
  const order = normalize(body);
  const existing = db.orders.find(item => item.submissionId === order.submissionId);
  if (existing) {
    if (!isDeepStrictEqual(orderIntent(existing), orderIntent(order))) {
      throw new CheckoutError('Este identificador ya pertenece a otro pedido.', 409);
    }
    return { order: existing, created: false };
  }
  const createdAt = new Date().toISOString();
  const date = createdAt.slice(0, 10).replace(/-/g, '');
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  const saved = { ...order, id: 'CHEESO-' + date + '-' + suffix, status: 'pending-coordination', createdAt };
  db.orders.push(saved);
  return { order: saved, created: true };
}

module.exports = { normalize, createOrder, isDirectItem, priceItems };
