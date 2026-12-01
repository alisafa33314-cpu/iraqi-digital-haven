import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createClient } from "@supabase/supabase-js";

// Integration tests require an authorized admin test session. Never commit credentials.
const url = process.env['VITE_SUPABASE_URL'];
const key = process.env['VITE_SUPABASE_PUBLISHABLE_KEY'] ?? process.env['VITE_SUPABASE_ANON_KEY'];
const token = process.env['DISCOUNT_TEST_TOKEN'];
test("discount rules against the store database", { skip: !url || !key || !token }, async (suite) => {
  if (!url || !key || !token) return;
  const admin = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const guest = createClient(url, key, { global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers); headers.delete('Authorization'); headers.set('apikey', key);
    return fetch(input, { ...init, headers });
  } }, auth: { persistSession: false } });
  const { data: products, error } = await admin.from('products').select('id,price').eq('is_active', true).limit(2);
  assert.equal(error, null);
  const first = products?.[0]; const second = products?.[1];
  assert.ok(first && second);
  const code = `TEST_${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { data: created, error: createError } = await admin.from('discount_codes').insert({ code, discount_type: 'percentage', discount_value: 20, applies_to_all: true, max_uses: 10 }).select().single();
  assert.equal(createError, null); assert.ok(created);
  const items = [{ product_id: first.id, quantity: 1 }, { product_id: second.id, quantity: 1 }];
  try {
    await suite.test('a new code starts at zero uses', () => assert.equal(created.used_count, 0));
    await suite.test('20 percent applies to all eligible products and normalizes lowercase', async () => {
      const { data, error } = await guest.rpc('discount_quote', { _code: ` ${code.toLowerCase()} `, _items: items });
      assert.equal(error, null);
      assert.equal(data.discount_amount, Math.round((Number(first.price) + Number(second.price)) * 0.2));
      assert.equal(data.code, code);
    });
    await suite.test('an Arabic code with a space is stored as typed and matched with extra spaces', async () => {
      const arabic = 'نتفلكس العراق';
      const { data: createdArabic, error: arabicError } = await admin.from('discount_codes').insert({ code: arabic, discount_type: 'percentage', discount_value: 50, applies_to_all: true, max_uses: 5 }).select().single();
      assert.equal(arabicError, null); assert.ok(createdArabic);
      try {
        assert.equal(createdArabic.code, arabic);
        const { data, error } = await guest.rpc('discount_quote', { _code: '  نتفلكس   العراق  ', _items: items });
        assert.equal(error, null);
        assert.equal(data.code, arabic);
        assert.equal(data.discount_amount, Math.round((Number(first.price) + Number(second.price)) * 0.5));
      } finally {
        assert.equal((await admin.from('discount_codes').delete().eq('code', arabic)).error, null);
      }
    });
    await suite.test('fixed discount only affects specified products and is capped at their price', async () => {
      assert.equal((await admin.from('discount_codes').update({ discount_type: 'fixed', discount_value: 999999, applies_to_all: false, product_ids: [first.id] }).eq('id', created.id)).error, null);
      const { data, error } = await guest.rpc('discount_quote', { _code: code, _items: items });
      assert.equal(error, null); assert.equal(data.discount_amount, Number(first.price)); assert.equal(data.total, Number(second.price));
    });
    await suite.test('a cart with no eligible product rejects the code', async () => {
      const { error } = await guest.rpc('discount_quote', { _code: code, _items: [{ product_id: second.id, quantity: 1 }] });
      assert.match(error?.message ?? '', /discount_not_applicable/);
    });
    await suite.test('10 of 10 uses rejects the code', async () => {
      assert.equal((await admin.from('discount_codes').update({ used_count: 10 }).eq('id', created.id)).error, null);
      const { error } = await guest.rpc('discount_quote', { _code: code, _items: items });
      assert.match(error?.message ?? '', /discount_exhausted/);
    });
    await suite.test('an empty maximum allows unlimited uses', async () => {
      assert.equal((await admin.from('discount_codes').update({ max_uses: null }).eq('id', created.id)).error, null);
      assert.equal((await guest.rpc('discount_quote', { _code: code, _items: items })).error, null);
    });
    await suite.test('a paused code rejects validation', async () => {
      assert.equal((await admin.from('discount_codes').update({ is_active: false }).eq('id', created.id)).error, null);
      assert.match((await guest.rpc('discount_quote', { _code: code, _items: items })).error?.message ?? '', /discount_invalid/);
    });
    await suite.test('guests cannot list codes or update the counter', async () => {
      const result = await guest.from('discount_codes').select('code');
      assert.ok(result.error || result.data?.length === 0);
      const update = await guest.from('discount_codes').update({ used_count: 0 }).eq('id', created.id).select('id');
      assert.ok(update.error || update.data?.length === 0);
      assert.equal((await admin.from('discount_codes').select('used_count').eq('id', created.id).single()).data?.used_count, 10);
    });
    await suite.test('failed checkout does not consume a use and concurrent guest orders cannot exceed one use', async () => {
      assert.equal((await admin.from('discount_codes').update({ is_active: true, used_count: 0, max_uses: 1 }).eq('id', created.id)).error, null);
      const { data: method } = await admin.from('payment_methods').select('id').eq('is_active', true).limit(1).single();
      assert.ok(method);
      const { data: quote, error } = await guest.rpc('discount_quote', { _code: code, _items: items, _payment_method_id: method.id });
      assert.equal(error, null);
      const args = { _items: items, _payment_method_id: method.id, _customer_name: 'اختبار خصم — يحذف تلقائياً', _customer_phone: '07000000000', _customer_email: '', _payment_proof_url: 'https://fpistor.com/logo.svg', _customer_ip: '', _discount_code: code, _expected_total: Number(quote.total) };
      const ids = [crypto.randomUUID(), crypto.randomUUID()];
      try {
        const failed = await guest.rpc('submit_checkout', { ...args, _order_id: crypto.randomUUID(), _expected_total: -1 });
        assert.match(failed.error?.message ?? '', /checkout_total_changed/);
        assert.equal((await admin.from('discount_codes').select('used_count').eq('id', created.id).single()).data?.used_count, 0);
        const results = await Promise.all(ids.map((id) => guest.rpc('submit_checkout', { ...args, _order_id: id })));
        assert.equal(results.filter((r) => r.error === null).length, 1);
        assert.equal(results.filter((r) => r.error?.message.includes('discount_exhausted')).length, 1);
        assert.equal((await admin.from('discount_codes').select('used_count').eq('id', created.id).single()).data?.used_count, 1);
        const { data: orders } = await admin.from('orders').select('id,user_id,total,discount_code,discount_amount').in('id', ids);
        assert.equal(orders?.length, 1);
        const order = orders?.[0]; assert.ok(order);
        assert.equal(order.user_id, null); assert.equal(order.discount_code, code); assert.equal(Number(order.total), Number(quote.total));
        assert.equal(Number(order.discount_amount), Number(first.price));
        assert.match((await guest.from('order_items').insert({ order_id: order.id, product_id: first.id, product_name: 'test', quantity: 1, unit_price: 1 })).error?.message ?? '', /order_already_finalized|row-level security/);
      } finally {
        for (const id of ids) assert.equal((await admin.rpc('admin_delete_order', { _code: '', _order_id: id })).error, null);
      }
    });
  } finally {
    assert.equal((await admin.from('discount_codes').delete().eq('id', created.id)).error, null);
  }
});