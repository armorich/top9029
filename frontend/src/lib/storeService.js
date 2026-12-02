import { supabase, isSupabaseConfigured } from './supabase';

function formatRuDate(isoString) {
  if (!isoString) return new Date().toLocaleDateString('ru-RU');
  return new Date(isoString).toLocaleDateString('ru-RU');
}

function formatRuDateTime(isoString) {
  if (!isoString) return new Date().toLocaleString('ru-RU').slice(0, 16);
  return new Date(isoString).toLocaleString('ru-RU').slice(0, 16);
}

export async function ensureAppUserProfile(email) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY');
  }
  const cleanEmail = email.trim().toLowerCase();

  const { data: existing, error: selectErr } = await supabase
    .from('app_users')
    .select('*')
    .ilike('email', cleanEmail)
    .maybeSingle();

  if (selectErr) throw selectErr;
  if (existing) {
    return { ...existing, created_at: formatRuDate(existing.created_at) };
  }

  const { data: inserted, error: insertErr } = await supabase
    .from('app_users')
    .insert({ email: cleanEmail, role: 'customer' })
    .select()
    .single();

  if (insertErr) throw insertErr;
  return { ...inserted, created_at: formatRuDate(inserted.created_at) };
}

export async function signInWithEmailPassword(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY');
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;

  const profile = await ensureAppUserProfile(data.user.email);
  return {
    id: data.user.id,
    email: profile.email,
    role: profile.role,
  };
}

export async function signUpWithEmailPassword(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY');
  }
  const cleanEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
  });
  if (error) throw error;

  const profile = await ensureAppUserProfile(cleanEmail);
  return {
    id: data.user?.id || profile.id,
    email: profile.email,
    role: profile.role,
    needsEmailConfirmation: !data.session,
  };
}

export async function signOutAuthUser() {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function getCurrentAuthSessionUser() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const authEmail = data.session?.user?.email;
  if (!authEmail) return null;

  const profile = await ensureAppUserProfile(authEmail);
  return {
    id: data.session.user.id,
    email: profile.email,
    role: profile.role,
  };
}

export async function fetchAllStoreData() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Не заданы VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY в .env.local');
  }

  const [partsRes, usersRes, garageRes, ordersRes, itemsRes] = await Promise.all([
    supabase.from('parts').select('*').order('id', { ascending: true }),
    supabase.from('app_users').select('*').order('created_at', { ascending: false }),
    supabase.from('garage_cars').select('*').order('id', { ascending: true }),
    supabase.from('orders').select('*').order('id', { ascending: false }),
    supabase.from('order_items').select('*').order('id', { ascending: true }),
  ]);

  const firstError =
    partsRes.error || usersRes.error || garageRes.error || ordersRes.error || itemsRes.error;
  if (firstError) throw firstError;

  const itemsByOrderId = new Map();
  for (const item of itemsRes.data || []) {
    const list = itemsByOrderId.get(item.order_id) || [];
    list.push({
      article: item.article,
      name: item.name,
      quantity: item.quantity,
      price: item.price,
    });
    itemsByOrderId.set(item.order_id, list);
  }

  const orders = (ordersRes.data || []).map((o) => ({
    id: o.id,
    doc_number: o.doc_number,
    customer_email: o.customer_email,
    total_amount: o.total_amount,
    status: o.status,
    created_at: formatRuDateTime(o.created_at),
    items: itemsByOrderId.get(o.id) || [],
  }));

  const users = (usersRes.data || []).map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    created_at: formatRuDate(u.created_at),
  }));

  return {
    parts: partsRes.data || [],
    users,
    garage: garageRes.data || [],
    orders,
  };
}

export async function createPartInDb(partPayload) {
  const { data, error } = await supabase
    .from('parts')
    .insert(partPayload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updatePartStockInDb(partId, nextStock) {
  const safeStock = Math.max(0, Number(nextStock) || 0);
  const { data, error } = await supabase
    .from('parts')
    .update({ stock: safeStock })
    .eq('id', partId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function addGarageCarInDb(carPayload) {
  const { data, error } = await supabase
    .from('garage_cars')
    .insert(carPayload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateOrderStatusInDb(orderId, status) {
  const { data, error } = await supabase
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateUserRoleInDb(userId, role) {
  const { data, error } = await supabase
    .from('app_users')
    .update({ role })
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function createOrderWithItemsInDb({ docNumber, customerEmail, totalAmount, items, updatedParts }) {
  const { data: orderRow, error: orderErr } = await supabase
    .from('orders')
    .insert({
      doc_number: docNumber,
      customer_email: customerEmail,
      total_amount: totalAmount,
      status: 'new',
    })
    .select()
    .single();

  if (orderErr) throw orderErr;

  const itemsToInsert = items.map((i) => ({
    order_id: orderRow.id,
    article: i.article,
    name: i.name,
    quantity: i.quantity,
    price: i.price,
  }));

  const { error: itemsErr } = await supabase.from('order_items').insert(itemsToInsert);
  if (itemsErr) throw itemsErr;

  for (const p of updatedParts) {
    const { error: stockErr } = await supabase
      .from('parts')
      .update({ stock: Math.max(0, p.stock) })
      .eq('id', p.id);
    if (stockErr) throw stockErr;
  }

  return {
    id: orderRow.id,
    doc_number: orderRow.doc_number,
    customer_email: orderRow.customer_email,
    total_amount: orderRow.total_amount,
    status: orderRow.status,
    created_at: formatRuDateTime(orderRow.created_at),
    items,
  };
}