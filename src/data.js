import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const configurationError = Boolean(url) !== Boolean(key);
export const supabase = url && key ? createClient(url, key) : null;
const currency = import.meta.env.VITE_CURRENCY || 'INR';
const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = amount => formatter.format(amount / 100);
export { currency };

export function localDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export const menu = [
  { id: 'cookie', name: 'Chocolate Chip Cookie', category: 'Cookies', price: 350, photo: 0 },
  { id: 'cheesecake', name: 'Strawberry Cheesecake', category: 'Cakes', price: 650, photo: 1 },
  { id: 'brownie', name: 'Fudge Brownie', category: 'Brownies', price: 450, photo: 2 },
  { id: 'matcha', name: 'Strawberry Matcha', category: 'Drinks', price: 600, photo: 3 },
  { id: 'latte', name: 'Iced Caramel Latte', category: 'Drinks', price: 550, photo: 4 },
  { id: 'cupcake', name: 'Vanilla Cupcake', category: 'Cakes', price: 400, photo: 5 },
];

const storageKey = 'baky-pos-v1';
function readLocal() {
  return JSON.parse(localStorage.getItem(storageKey) || '{"orders":[],"expenses":[]}');
}

async function allRows(table, sortingColumn, filter) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const query = supabase.from(table).select('*').order(sortingColumn, { ascending: table === 'baky_products' }).order('id').range(offset, offset + pageSize - 1);
    const { data, error } = await (filter ? filter(query) : query);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function loadData(demo = false) {
  if (demo || !supabase) return { menu, ...readLocal() };
  const [products, orders, expenses] = await Promise.all([
    allRows('baky_products', 'position', query => query.eq('active', true)),
    allRows('baky_orders', 'created_at'),
    allRows('baky_expenses', 'expense_date'),
  ]);
  return { menu: products, orders, expenses };
}

export async function saveOrder(order, demo = false) {
  if (supabase && !demo) {
    const { data, error } = await supabase.rpc('baky_record_order', {
      order_id: order.id,
      method: order.payment,
      cart: order.items.map(({ id, quantity, price }) => ({ id, quantity, price })),
      sale_date: order.sale_date,
      details: order.payment_details,
    });
    if (error) throw error;
    return data;
  }
  return saveLocal('orders', order);
}

export async function saveExpense(expense, demo = false) {
  if (supabase && !demo) {
    const { data, error } = await supabase.from('baky_expenses')
      .upsert(expense, { onConflict: 'id', ignoreDuplicates: true }).select().maybeSingle();
    if (error) throw error;
    if (data) return data;
    const existing = await supabase.from('baky_expenses').select('*').eq('id', expense.id).single();
    if (existing.error) throw existing.error;
    return existing.data;
  }
  return saveLocal('expenses', expense);
}

function saveLocal(collection, record) {
  const data = readLocal();
  const existing = data[collection].find(item => item.id === record.id);
  if (existing) return existing;
  data[collection].unshift(record);
  localStorage.setItem(storageKey, JSON.stringify(data));
  return record;
}

export async function getRole() {
  const { data, error } = await supabase.rpc('baky_my_role');
  if (error) throw error;
  return data;
}

export async function listStaff() {
  const { data, error } = await supabase.rpc('baky_list_staff');
  if (error) throw error;
  return data;
}

export async function manageStaff(action, staffNumber, password, name) {
  const { data, error } = await supabase.functions.invoke('manage-staff', { body: { action, staffNumber, password, name } });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data;
}

export async function saveProduct(product) {
  const { data, error } = await supabase.from('baky_products').upsert(product).select().single();
  if (error) throw error;
  return data;
}
export async function clearMenu() {
  const { error } = await supabase.rpc('baky_clear_menu');
  if (error) throw error;
}

export async function loadAttendance(date) {
  const { data, error } = await supabase.from('baky_attendance').select('*').eq('attendance_date', date).order('staff_number');
  if (error) throw error;
  return data;
}

export async function saveAttendance(record) {
  const { data, error } = await supabase.from('baky_attendance').upsert(record, { onConflict: 'staff_number,attendance_date' }).select().single();
  if (error) throw error;
  return data;
}
