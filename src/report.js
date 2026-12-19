import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const inr = cents => '₹' + (Number(cents || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export async function downloadDailyImage(date, orders, expenses) {
  const width = 800;
  const rowCount = orders.reduce((count, order) => count + (order.items?.length || 0) + 2, 0);
  const height = Math.max(880, 320 + rowCount * 42 + Math.max(1, expenses.length) * 29 + 300);
  const scale = 1.5;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create report image.');
  ctx.scale(scale, scale);
  const green = '#254d28', pale = '#eaf5df', ink = '#1c2b1e', muted = '#647263', line = '#d6e7ca';
  const fill = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const text = (value, x, y, size = 15, weight = 500, color = ink, align = 'left') => {
    ctx.fillStyle = color; ctx.font = `${weight} ${size}px Anek, Arial, sans-serif`; ctx.textAlign = align;
    ctx.fillText(String(value), x, y);
  };
  const rule = (y, color = line) => fill(color, 36, y, 728, 1);
  fill('#ffffff', 0, 0, width, height);
  text('BAKY', 38, 78, 42, 800, green);
  text('Daily Sales Report', 40, 108, 17, 700, green);
  text('DATE', 762, 60, 11, 700, muted, 'right');
  text(new Date(date + 'T12:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), 762, 84, 17, 800, green, 'right');
  fill('#a9d68c', 36, 126, 728, 3);
  text(`TRANSACTIONS (${orders.length} ${orders.length === 1 ? 'ORDER' : 'ORDERS'})`, 38, 165, 16, 800, green);
  let y = 182;
  fill(green, 36, y, 728, 39);
  text('Item', 48, y + 26, 14, 700, '#fff'); text('Qty', 518, y + 26, 14, 700, '#fff', 'right');
  text('Rate', 626, y + 26, 14, 700, '#fff', 'right'); text('Amount', 750, y + 26, 14, 700, '#fff', 'right');
  y += 39;
  for (const order of orders) {
    fill(pale, 36, y, 728, 34);
    const time = order.created_at ? new Date(order.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
    text(`${time}  •  ${order.payment || 'Payment'}  •  ${order.id ? '#' + order.id.slice(0, 8).toUpperCase() : ''}`, 48, y + 23, 13, 700, green);
    y += 34;
    for (const item of order.items || []) {
      fill('#fff', 36, y, 728, 42);
      text(item.name || 'Item', 48, y + 27, 14); text(item.quantity || 0, 518, y + 27, 14, 500, ink, 'right');
      text(inr(item.price), 626, y + 27, 14, 500, ink, 'right');
      text(inr((item.quantity || 0) * (item.price || 0)), 750, y + 27, 14, 800, green, 'right');
      y += 42; rule(y);
    }
    fill('#f6faf2', 36, y, 728, 38);
    text('Order total', 626, y + 25, 13, 700, ink, 'right'); text(inr(order.total), 750, y + 25, 14, 800, green, 'right');
    y += 39;
    fill('#a9d68c', 36, y, 728, 2); y += 2;
  }
  if (!orders.length) { text('No orders recorded for this day.', 48, y + 35, 15, 500, muted); y += 65; }
  y += 30;
  const sales = orders.reduce((sum, order) => sum + Number(order.total || 0), 0);
  const cost = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const cardWidth = 228;
  const card = (x, title, amount, sub) => {
    fill('#f4f9ef', x, y, cardWidth, 108);
    fill('#a9d68c', x, y, cardWidth, 3);
    text(title.toUpperCase(), x + 14, y + 27, 12, 800, muted);
    text(inr(amount), x + 14, y + 68, 24, 800, green);
    text(sub, x + 14, y + 91, 12, 500, muted);
  };
  card(36, 'Revenue', sales, `${orders.length} orders`);
  card(286, 'Expenses', cost, `${expenses.length} entries`);
  card(536, 'Sales less expenses', sales - cost, 'Net after shop expenses');
  y += 132;
  text('PAYMENT BREAKDOWN', 38, y, 15, 800, green); y += 12;
  const methods = ['PhonePe', 'Cash', 'Online', 'Split'];
  for (const method of methods) {
    const amount = orders.filter(order => order.payment === method).reduce((sum, order) => sum + Number(order.total || 0), 0);
    y += 27; text(method, 46, y, 14, 600, ink); text(inr(amount), 752, y, 14, 800, green, 'right'); rule(y + 8);
  }
  y += 42;
  text('SHOP EXPENSES', 38, y, 15, 800, green);
  if (!expenses.length) { y += 32; text('No expenses recorded.', 46, y, 14, 500, muted); }
  for (const expense of expenses) {
    y += 29;
    text(`${expense.description || 'Expense'}  •  ${expense.paid_by === 'Dhaarun' ? 'Dharun' : expense.paid_by || 'Dharun'}`, 46, y, 13, 500, ink);
    text(inr(expense.amount), 752, y, 13, 700, green, 'right');
  }
  rule(height - 70);
  text('BAKY DESSERT HOUSE', 38, height - 43, 11, 800, green);
  text('Generated ' + new Date().toLocaleString('en-IN'), 762, height - 43, 11, 500, muted, 'right');
  const dataUrl = canvas.toDataURL('image/png');
  const name = `baky-daily-sales-${date}.png`;
  if (Capacitor.isNativePlatform()) {
    const file = await Filesystem.writeFile({ path: name, data: dataUrl.split(',')[1], directory: Directory.Cache });
    await Share.share({ title: 'Baky daily sales report', url: file.uri, dialogTitle: 'Save or share report' });
  } else {
    const link = document.createElement('a');
    link.href = dataUrl; link.download = name; document.body.appendChild(link); link.click(); link.remove();
  }
}
