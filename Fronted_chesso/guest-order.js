'use strict';

const openGuestOrder = (() => {
  const dialog = document.getElementById('order-dialog');
  const form = document.getElementById('order-form');
  const receipt = document.getElementById('order-receipt');
  const title = document.getElementById('order-title');
  const summary = document.getElementById('order-summary');
  const error = document.getElementById('order-error');
  const submit = document.getElementById('order-submit');
  const close = document.getElementById('order-close');
  const code = document.getElementById('order-code');
  const whatsapp = document.getElementById('order-whatsapp');
  const { department, province, district, phone } = form.elements;
  const regions = window.CHEESO_UBIGEO;
  const pending = new Map();
  let selection;
  let submitting = false;

  function fill(select, entries, placeholder) {
    select.replaceChildren(new Option(placeholder, ''), ...entries.map(entry => new Option(entry.name, entry.code)));
    select.disabled = !entries.length;
  }

  fill(department, regions, 'Selecciona el departamento');
  department.addEventListener('change', () => {
    const region = regions.find(entry => entry.code === department.value);
    fill(province, region?.provinces ?? [], 'Selecciona la provincia');
    fill(district, [], 'Selecciona el distrito');
  });
  province.addEventListener('change', () => {
    const region = regions.find(entry => entry.code === department.value);
    const selected = region?.provinces.find(entry => entry.code === province.value);
    fill(district, selected?.districts ?? [], 'Selecciona el distrito');
  });
  phone.addEventListener('input', () => phone.setCustomValidity(''));

  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => {
    if (submitting) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    whatsapp.removeAttribute('href');
    if (document.getElementById('cart-dialog').open && form.hidden) document.getElementById('cart-close').focus();
  });

  async function retryKey(payload) {
    // The form stays in memory. Only the digest and random submission ID survive a reload.
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return 'cheeso-order-' + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  function submissionIdFor(key) {
    let submissionId = pending.get(key);
    try { submissionId ||= sessionStorage.getItem(key); } catch {}
    submissionId ||= crypto.randomUUID();
    pending.set(key, submissionId);
    try { sessionStorage.setItem(key, submissionId); } catch {}
    return submissionId;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitting) return;
    const customer = {
      name: form.elements.namedItem('name').value.trim(),
      phone: phone.value.replace(/[\s()-]/g, '').replace(/^\+?51(?=9\d{8}$)/, '')
    };
    if (!/^9\d{8}$/.test(customer.phone)) {
      phone.setCustomValidity('Ingresa un celular peruano de 9 dígitos que empiece por 9.');
      phone.reportValidity();
      return;
    }

    const payload = { customer, delivery: { districtCode: district.value }, items: selection.items };
    submitting = true;
    submit.disabled = close.disabled = true;
    submit.textContent = 'Guardando…';
    error.textContent = '';
    try {
      const key = await retryKey(payload);
      const response = await fetch('/api/checkout-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, submissionId: submissionIdFor(key) }),
        signal: AbortSignal.timeout(18000)
      });
      const data = await response.json();
      if (!response.ok) {
        error.textContent = response.status < 500 && data.error ? data.error : 'No pudimos guardar tu solicitud. Intenta nuevamente.';
        return;
      }
      const order = data.order;
      if (!order?.id) throw new Error('Missing order ID');

      const lines = order.items.map(item =>
        item.qty + ' × ' + item.name + ' · ' + rates[item.rate].name + ' · ' + money(item.pricePerKg) + '/kg'
      );
      const estimate = selection.quote
        ? 'Cotización: peso real e importe final por confirmar.'
        : 'Subtotal estimado: ' + money(order.totals.knownProductsSubtotal) + '. Envío por coordinar.';
      const message = [
        '¡Hola, CHEESO! Quisiera coordinar ' + (selection.quote ? 'la cotización ' : 'el pedido ') + order.id + '.',
        ...lines,
        estimate
      ].join('\n');
      pending.delete(key);
      try { sessionStorage.removeItem(key); } catch {}
      selection.onSaved?.();
      form.reset();
      department.dispatchEvent(new Event('change'));
      form.hidden = true;
      title.textContent = selection.quote ? 'Cotización registrada' : 'Pedido registrado';
      code.textContent = 'Código: ' + order.id;
      whatsapp.href = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(message);
      receipt.hidden = false;
      code.focus();
    } catch {
      error.textContent = 'No pudimos guardar tu solicitud. Tus datos siguen en el formulario. Intenta nuevamente.';
    } finally {
      submitting = false;
      submit.disabled = close.disabled = false;
      submit.textContent = selection.action;
    }
  });

  return (items, onSaved) => {
    if (dialog.open) return;
    const quote = items[0].productId === 'queso-grande';
    selection = { items, onSaved, quote, action: quote ? 'Registrar cotización' : 'Registrar pedido' };
    title.textContent = submit.textContent = selection.action;
    summary.textContent = quote
      ? items[0].qty + ' × molde grande · ' + rates[items[0].rate].name + ' a S/ ' + rates[items[0].rate].price + '/kg. Peso e importe por coordinar.'
      : 'Subtotal: ' + money(items.reduce((total, item) => total + rates[item.rate].price * item.qty, 0)) + ' · envío por coordinar.';
    error.textContent = '';
    form.hidden = false;
    receipt.hidden = true;
    dialog.showModal();
  };
})();
