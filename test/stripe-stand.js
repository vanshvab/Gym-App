/* A stand-in for Stripe, for test/worker-billing.test.js. Not Stripe: it keeps
   subscriptions, invoices, payments, refunds and checkout pages in memory and
   answers the calls worker/billing.js makes in the shapes docs.stripe.com
   documents for API version 2026-12-16.endive, read 22 Dec 2026:
     api/subscriptions/object      period dates live on items.data[0]; times in seconds
     api/subscriptions/cancel      DELETE → the subscription, status canceled; a
                                   second DELETE → 404 resource_missing
     api/invoices/object           parent.subscription_details.subscription
     api/invoice-payment/list      payment.payment_intent; filters payment[type], payment[payment_intent]
     api/refunds/create            a second refund → 400 charge_already_refunded
     api/checkout/sessions/list    filter subscription
     api/checkout/sessions         status open | complete | expired; only an open one expires
     api/idempotent_requests       the same key gives the first answer; with other
                                   parameters, 400 idempotency_error
     payments/managed-payments/update-checkout   the parameters it refuses
   Ids are made up. Nothing here reaches the network. */
const crypto = require('crypto');
const S = ms => Math.floor(ms / 1000);

function stripeStand(o) {
  o = Object.assign({ live: true }, o);
  const X = { subs: {}, invoices: {}, pays: [], refunds: [], sessions: {}, calls: [], down: false, keys: {}, n: 0, live: o.live };
  const id = p => p + '_' + String(++X.n).padStart(4, '0') + 'Test';
  const err = (status, code, param, type) => [status, { error: { code, param, type: type || 'invalid_request_error', message: 'made-up words that must never be shown' } }];

  X.sub = (over) => {
    const at = over.start || Date.now(), plan = over.plan || 'month', ext = over.id || id('sub');
    const end = over.end || new Date(new Date(at).setUTCMonth(new Date(at).getUTCMonth() + (plan === 'year' ? 12 : 1))).getTime();
    const inv = id('in'), pi = id('pi');
    const paid = over.paid !== false && over.status !== 'incomplete' && over.status !== 'trialing';
    X.invoices[inv] = { id: inv, object: 'invoice', amount_paid: paid ? (plan === 'year' ? 64900 : 8900) : 0, currency: 'nok', status: 'paid', livemode: X.live,
      parent: { type: 'subscription_details', quote_details: null, subscription_details: { metadata: over.metadata || {}, subscription: ext } } };
    if (paid) X.pays.push({ id: id('inpay'), object: 'invoice_payment', amount_paid: X.invoices[inv].amount_paid, currency: 'nok', invoice: inv, is_default: true, livemode: X.live,
      payment: { type: 'payment_intent', payment_intent: pi }, status: 'paid', status_transitions: { canceled_at: null, paid_at: S(at) } });
    return X.subs[ext] = { id: ext, object: 'subscription', cancel_at: null, cancel_at_period_end: false, canceled_at: null, created: S(at), currency: 'nok',
      customer: over.customer || id('cus'), ended_at: null,
      items: { object: 'list', data: [{ id: id('si'), object: 'subscription_item', current_period_start: S(over.pstart || at), current_period_end: S(end),
        price: { id: over.price || (plan === 'year' ? 'price_year' : 'price_month'), object: 'price', currency: 'nok', recurring: { interval: plan, interval_count: 1 }, tax_behavior: 'inclusive', unit_amount: plan === 'year' ? 64900 : 8900 } }] },
      latest_invoice: inv, livemode: X.live, metadata: over.metadata || {}, start_date: S(at), status: over.status || 'active', trial_end: over.trial ? S(over.trial) : null };
  };
  X.pi = sub => X.pays.find(p => p.invoice === sub.latest_invoice).payment.payment_intent;
  /* What the buyer does on the hosted page. */
  X.pay = sid => { const s = X.sessions[sid]; if (s.status !== 'open') throw new Error('the page is ' + s.status);
    const sub = X.sub({ plan: s.price === 'price_year' ? 'year' : 'month', metadata: s.submeta, customer: s.customer || undefined });
    Object.assign(s, { status: 'complete', payment_status: 'paid', subscription: sub.id, customer: sub.customer, url: null }); return sub; };

  X.together = n => { let go, left = n; const all = new Promise((ok, no) => { go = ok; setTimeout(() => no(new Error('the taps never met')), 10000).unref(); });
    X.meet = () => { if (!--left) { X.meet = null; go(); } return all; }; };
  X.net = async (url, init) => {
    const u = new URL(url), path = u.pathname.replace(/^\/v1\//, ''), m = init.method, q = new URLSearchParams(m === 'POST' ? init.body : u.search);
    const h = init.headers;
    X.calls.push({ m, path, q, h });
    if (X.down) throw new TypeError('fetch failed');
    if (!/^Bearer (sk|rk)_(live|test)_/.test(h.authorization) || h['stripe-version'] !== '2026-12-16.endive') throw new Error('stripe stand: bad headers');
    /* X.together(n): the next n new pages are asked for before any of them is answered, as taps at once are */
    if (X.meet && m === 'POST' && path === 'checkout/sessions') await X.meet();
    const key = h['idempotency-key'];
    let r;
    if (key && X.keys[key]) r = X.keys[key].q === q.toString() ? X.keys[key].r : err(400, 'idempotency_key_in_use', '', 'idempotency_error');
    else { r = X.answer(m, path, q); if (key) X.keys[key] = { q: q.toString(), r }; }
    return new Response(JSON.stringify(r[1]), { status: r[0], headers: { 'content-type': 'application/json' } });
  };
  X.answer = (m, path, q) => {
    let k;
    if ((k = path.match(/^subscriptions\/(\w+)$/))) {
      const s = X.subs[k[1]];
      if (!s) return err(404, 'resource_missing', 'id');
      if (m === 'GET') return [200, s];
      if (s.status === 'canceled') return err(404, 'resource_missing', 'id');
      if (m === 'POST') { if (q.get('cancel_at_period_end') === 'true') Object.assign(s, { cancel_at_period_end: true, canceled_at: S(Date.now()), cancel_at: s.items.data[0].current_period_end }); return [200, s]; }
      Object.assign(s, { status: 'canceled', canceled_at: S(Date.now()), ended_at: S(Date.now()) }); return [200, s];
    }
    if (path === 'invoices' && m === 'GET') return [200, { object: 'list', has_more: false, data: Object.values(X.invoices).filter(i => i.parent.subscription_details.subscription === q.get('subscription') && i.status === q.get('status')) }];
    if ((k = path.match(/^invoices\/(\w+)$/))) return X.invoices[k[1]] ? [200, X.invoices[k[1]]] : err(404, 'resource_missing', 'invoice');
    if (path === 'invoice_payments') return [200, { object: 'list', has_more: false, data: X.pays.filter(p => (!q.get('invoice') || p.invoice === q.get('invoice')) &&
      (!q.get('payment[payment_intent]') || (q.get('payment[type]') === 'payment_intent' && p.payment.payment_intent === q.get('payment[payment_intent]')))) }];
    if (path === 'refunds' && m === 'POST') {
      const pi = q.get('payment_intent');
      if (X.refunds.some(r => r.payment_intent === pi)) return err(400, 'charge_already_refunded', '');
      const r = { id: id('re'), object: 'refund', amount: X.pays.find(p => p.payment.payment_intent === pi).amount_paid, payment_intent: pi, reason: q.get('reason'), status: 'succeeded' };
      X.refunds.push(r); return [200, r];
    }
    if (path === 'checkout/sessions' && m === 'POST') {
      for (const p of ['adaptive_pricing', 'automatic_tax', 'payment_method_types', 'custom_text[submit]', 'invoice_creation', 'customer_update'])
        if ([...q.keys()].some(x => x.startsWith(p))) return err(400, 'parameter_unknown', p);
      if (q.get('managed_payments[enabled]') !== 'true' || q.get('mode') !== 'subscription') return err(400, 'parameter_missing', 'managed_payments');
      if (q.get('customer') && !Object.values(X.subs).some(s => s.customer === q.get('customer'))) return err(400, 'resource_missing', 'customer');
      if (q.get('customer') && q.get('customer_email')) return err(400, 'parameter_invalid', 'customer_email');
      const exp = +q.get('expires_at') - Date.now() / 1000;
      if (!(exp >= 1800 - 5 && exp <= 86400)) return err(400, 'parameter_invalid_integer', 'expires_at');
      const sid = id(X.live ? 'cs_live' : 'cs_test'), submeta = {};
      for (const [a, v] of q) { const y = a.match(/^subscription_data\[metadata\]\[(\w+)\]$/); if (y) submeta[y[1]] = v; }
      return [200, X.sessions[sid] = { id: sid, object: 'checkout.session', status: 'open', payment_status: 'unpaid', customer: q.get('customer'), subscription: null, livemode: X.live,
        url: 'https://checkout.stripe.com/c/pay/' + sid, price: q.get('line_items[0][price]'), submeta }];
    }
    if (path === 'checkout/sessions' && m === 'GET') return [200, { object: 'list', has_more: false, data: Object.values(X.sessions).filter(s => s.subscription === q.get('subscription')) }];
    if ((k = path.match(/^checkout\/sessions\/(\w+)(\/expire)?$/))) {
      const s = X.sessions[k[1]];
      if (!s) return err(404, 'resource_missing', 'session');
      if (!k[2]) return [200, s];
      if (s.status !== 'open') return err(400, '', '');
      s.status = 'expired'; s.url = null; return [200, s];
    }
    if (path === 'billing_portal/sessions') return [200, { id: id('bps'), object: 'billing_portal.session', customer: q.get('customer'), url: 'https://billing.stripe.com/p/session/test_1' }];
    throw new Error('stripe stand: not a call it knows: ' + m + ' ' + path);
  };

  /* A notification, signed as webhooks/signature documents: t=…,v1=HMAC-SHA256("<t>.<body>"). */
  X.event = (type, object, over) => JSON.stringify(Object.assign({ id: id('evt'), object: 'event', api_version: '2026-12-16.endive', created: S(Date.now()), livemode: X.live, type, data: { object } }, over));
  X.sign = (secret, raw, t) => { t = t || S(Date.now()); return 't=' + t + ',v1=' + crypto.createHmac('sha256', secret).update(t + '.' + raw).digest('hex') + ',v0=' + 'ab'.repeat(32); };
  return X;
}
module.exports = { stripeStand };
