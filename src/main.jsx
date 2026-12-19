import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Banknote, ChartColumn, CalendarDays, CalendarCheck2, CakeSlice, ChevronRight, ClipboardList, Cookie, CreditCard, CupSoda, Download, House, LayoutGrid, ListOrdered, LogOut, Menu as MenuIcon, Minus, Plus, Receipt, Search, ShoppingBag, UsersRound, Wallet, X } from 'lucide-react';
import { configurationError, currency, clearMenu, getRole, listStaff, manageStaff, loadData, loadAttendance, localDate, money, saveAttendance, saveExpense, saveOrder, saveProduct, supabase } from './data';
import { downloadDailyImage } from './report';
import './styles.css';

const views = [
  { name: 'Point of Sale', icon: House },
  { name: 'Orders', icon: ListOrdered },
  { name: 'Expenses', icon: Wallet },
  { name: 'Daily Summary', icon: ChartColumn },
];
const categories = { Cookies: Cookie, Cakes: CakeSlice, Brownies: Cookie, Drinks: CupSoda };
const expenseCategories = ['Fuel', 'Ice cream & Milk', 'Ice Cream', 'Milk', 'Water', 'Oil', 'Viveha'];
const payments = [{ name: 'PhonePe', icon: Wallet }, { name: 'Cash', icon: Banknote }, { name: 'Online', icon: CreditCard }, { name: 'Split', icon: Wallet }];
const id = () => crypto.randomUUID();
const orderNumber = order => '#' + order.id.slice(0, 8).toUpperCase();
const addRecord = (records, record) => [record, ...records.filter(item => item.id !== record.id)];
const errorMessage = error => error?.message || 'Something went wrong. Please try again.';
const paidByName = name => name === 'Dhaarun' ? 'Dharun' : name || 'Dharun';
const formatDate = date => new Date(date + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
function Brand() {
  return <div className="brand"><span className="brand-icon"><CakeSlice size={22} /></span><div><strong>Baky</strong><span>DESSERT HOUSE</span></div></div>;
}

function Photo({ product }) {
  return Number.isInteger(product.photo) && product.photo >= 0 && product.photo < 6
    ? <div className="photo"><div className="photo-crop"><div className="photo-tile" style={{ backgroundPosition: (product.photo % 3) * 50 + '% ' + Math.floor(product.photo / 3) * 100 + '%' }} /></div></div>
    : <div className="photo placeholder"><CakeSlice size={32} /></div>;
}

function Empty({ icon: Icon, title, children }) {
  return <div className="empty"><div className="empty-icon"><Icon size={25} /></div><strong>{title}</strong><p>{children}</p></div>;
}

function App() {
  const [view, setView] = useState(views[0].name);
  const [sideOpen, setSideOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [demo, setDemo] = useState(!supabase);
  const [session, setSession] = useState(null);
  const [role, setRole] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, retry] = useState(0);
  const [help, setHelp] = useState(false);
  const [today, setToday] = useState(localDate);
  const canLoad = demo || Boolean(session && role);
  const dataset = demo ? 'demo' : session?.user.id;

  useEffect(() => {
    const timer = setInterval(() => setToday(localDate()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    let fullHeight = viewport?.height || window.innerHeight;
    const editableFocused = () => document.activeElement?.matches('input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]');
    const update = () => {
      const height = viewport?.height || window.innerHeight;
      if (!editableFocused() && height > fullHeight) fullHeight = height;
      setKeyboardOpen(Boolean(editableFocused() && fullHeight - height > 120));
    };
    const onFocus = () => window.setTimeout(update, 120);
    window.addEventListener('focusin', onFocus);
    window.addEventListener('focusout', update);
    viewport?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('focusout', update);
      viewport?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || demo) { setRole(null); return; }
    let live = true;
    getRole().then(value => { if (live) setRole(value); }, failure => { if (live) setError(errorMessage(failure)); });
    return () => { live = false; };
  }, [session, demo]);

  useEffect(() => {
    if (!canLoad || configurationError) return;
    let live = true;
    setData(null);
    setError('');
    loadData(demo).then(
      result => { if (live) setData({ ...result, dataset }); },
      failure => { if (live) setError(errorMessage(failure)); },
    );
    return () => { live = false; };
  }, [canLoad, demo, dataset, version]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  function onSaved(collection, record) {
    setData(current => current?.dataset === dataset ? { ...current, [collection]: addRecord(current[collection], record) } : current);
    setNotice(collection === 'orders' ? 'Order recorded' : 'Expense recorded');
  }

  const ready = data && data.dataset === dataset && canLoad;

  return <div className={'app' + (keyboardOpen ? ' keyboard-open' : '')}>
    <aside className="sidebar">
      <div className="brand-row"><Brand /><button className="icon-button side-trigger" aria-label="Open side menu" onClick={() => setSideOpen(true)}><MenuIcon size={21} /></button></div>
      <nav aria-label="Workspace">
        <p>WORKSPACE</p>
        {views.map(({ name, icon: Icon }) => <button key={name} type="button" aria-label={name} title={name} aria-current={view === name ? 'page' : undefined} onClick={() => setView(name)}><Icon size={20} /><span className="nav-label">{name}</span>{view === name && <ChevronRight size={15} className="nav-arrow" />}</button>)}
      </nav>
      <div className="sidebar-foot">
        <span className="avatar">B</span><div><strong>Baky Dessert House</strong><small>{demo ? 'Demo workspace' : 'Shop workspace'}</small></div>
      </div>
    </aside>

    <div className="workspace">
      <header className="topbar">
        <div className="topbar-title"><div className="crumb"><span>Workspace</span><ChevronRight size={14} /><strong>{view}</strong></div></div>
        <div className="top-actions"><span className="today"><CalendarDays size={16} />{formatDate(today)}</span>
          {demo && <span className="status"><i />Demo mode</span>}
          {supabase && demo && <button className="outline compact" onClick={() => { setDemo(false); setError(''); }}>Live workspace</button>}
        </div>
      </header>

      {configurationError ? <div className="center-panel"><h1>Connection needs setup</h1><p>Set both Supabase values and restart the app.</p></div>
      : !canLoad ? <SignIn />
      : !ready ? <div className="center-panel" role={error ? 'alert' : 'status'}><h1>{error ? 'Couldn’t load the workspace' : 'Loading workspace…'}</h1>
        {error && <><p>{error}</p><button className="primary" onClick={() => retry(version + 1)}>Retry</button>{supabase && !demo && <button className="outline" onClick={() => { setError(''); setDemo(true); }}>Open demo</button>}</>}
      </div>
      : <div hidden={view !== 'Point of Sale'}><Register key={dataset} menu={data.menu} orders={data.orders} expenses={data.expenses} today={today} staffName={demo ? 'Team' : role === 'admin' ? 'Admin' : session?.user?.user_metadata?.display_name || session?.user?.email?.split('@')[0] || 'Staff'} demo={demo} onSaved={onSaved} onNavigate={setView} onMenuProblem={() => setHelp(true)} /></div>}
      {ready && view === 'Orders' && <Ledger type="orders" data={data.orders} today={today} />}
      {ready && view === 'Expenses' && <Ledger type="expenses" data={data.expenses} today={today} demo={demo} onSaved={onSaved} />}
      {ready && view === 'Staff' && role === 'admin' && <StaffManager />}
      {ready && view === 'Menu' && role === 'admin' && <MenuManager menu={data.menu} onSaved={product => { setData(current => ({ ...current, menu: [...current.menu.filter(item => item.id !== product.id), product] })); setNotice('Menu item saved'); }} />}
      {ready && view === 'Attendance' && role === 'admin' && <AttendanceManager />}
      {ready && view === 'Daily Summary' && <DailySummary orders={data.orders} expenses={data.expenses} today={today} />}
      {ready && view === 'Monthly Summary' && role === 'admin' && <MonthlySummary orders={data.orders} expenses={data.expenses} today={today} />}
    </div>
    {sideOpen && <div className="side-overlay" onClick={() => setSideOpen(false)}><aside className="side-drawer" role="dialog" aria-modal="true" aria-label="Side menu" onClick={event => event.stopPropagation()}><header><Brand /><button className="icon-button" aria-label="Close side menu" onClick={() => setSideOpen(false)}><X size={20} /></button></header><div className="side-links">{role === 'admin' && !demo && <><button onClick={() => { setView('Staff'); setSideOpen(false); }}><UsersRound size={19} />Manage staff</button><button onClick={() => { setView('Menu'); setSideOpen(false); }}><ClipboardList size={19} />Menu management</button><button onClick={() => { setView('Attendance'); setSideOpen(false); }}><CalendarCheck2 size={19} />Staff attendance</button><button onClick={() => { setView('Monthly Summary'); setSideOpen(false); }}><ChartColumn size={19} />Monthly summary</button></>}{supabase && demo && <button onClick={() => { setDemo(false); setSideOpen(false); }}>Live workspace</button>}{supabase && !demo && session && <button onClick={async () => { setSideOpen(false); const { error } = await supabase.auth.signOut(); if (error) setNotice(error.message); else setView('Point of Sale'); }}><LogOut size={19} />Logout</button>}</div></aside></div>}
    {notice && <div className="toast" role="status">{notice}</div>}
    {help && <Modal title="Menu setup" onClose={() => setHelp(false)}><p>Add active products in the Supabase catalog to take orders.</p></Modal>}
  </div>;
}

function MenuManager({ menu, onSaved }) {
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(event) { event.preventDefault(); setBusy(true); setError(''); const f = new FormData(event.currentTarget); try { onSaved(await saveProduct({ id: String(f.get('id')).trim().toLowerCase().replace(/\\s+/g, '-'), name: String(f.get('name')).trim(), category: String(f.get('category')).trim(), price: Math.round(Number(f.get('price')) * 100), photo: Number(f.get('photo') || 0), position: menu.length + 1, active: true })); event.currentTarget.reset(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); } }
  const groups = Object.groupBy ? Object.groupBy(menu, item => item.category) : menu.reduce((out, item) => ((out[item.category] ||= []).push(item), out), {});
  async function clearAll() { if (!window.confirm('Remove every menu item?')) return; setBusy(true); try { await clearMenu(); window.location.reload(); } catch (e) { setError(errorMessage(e)); setBusy(false); } }
  return <main className="ledger"><div className="page-heading ledger-heading"><div><h1>Menu management</h1><p>Only admins can add products and set prices.</p></div><button className="danger" onClick={clearAll} disabled={busy}>Remove all items</button></div><section className="ledger-table staff-card"><form onSubmit={submit}><div className="form-row"><label>Product name<input name="name" required /></label><label>Category<input name="category" placeholder="Cakes, Drinks…" required /></label></div><div className="form-row"><label>Price (₹)<input name="price" type="number" min="1" step="0.01" required /></label><label>Photo tile (0–5)<input name="photo" type="number" min="0" max="5" defaultValue="0" /></label></div><label>Product ID<input name="id" placeholder="strawberry-cake" required /></label>{error && <p className="error">{error}</p>}<button className="primary" disabled={busy}>Add menu item</button></form></section><div className="menu-groups">{Object.entries(groups).map(([category, items]) => <section className="ledger-table" key={category}><h2>{category}</h2>{items.map(item => <div className="detail-row" key={item.id}><span>{item.name}</span><strong>{money(item.price)}</strong></div>)}</section>)}{!menu.length && <section className="ledger-table empty-menu"><strong>No menu items</strong><p>Add your first product above.</p></section>}</div></main>;
}

function AttendanceManager() {
  const [date, setDate] = useState(localDate); const [staff, setStaff] = useState([]); const [rows, setRows] = useState([]); const [error, setError] = useState('');
  useEffect(() => { Promise.all([listStaff(), loadAttendance(date)]).then(([people, records]) => { setStaff(people); setRows(records); }, e => setError(errorMessage(e))); }, [date]);
  const update = (number, field, value) => setRows(current => { const old = current.find(row => row.staff_number === number) || { staff_number: number, attendance_date: date, base_pay: 15000, scheduled_hours: 3.5, late_minutes: 0, closing_minutes: 0, present: true }; return [...current.filter(row => row.staff_number !== number), { ...old, [field]: value }]; });
  async function save(row) {
    try {
      const hours = Number(row.scheduled_hours || 3.5) + Number(row.closing_minutes || 0) / 60 - Number(row.late_minutes || 0) / 60;
      const salary = Math.max(0, Math.round((150 * hours / 3.5) * 100));
      const saved = await saveAttendance({ ...row, base_pay: 15000, late_minutes: Number(row.late_minutes || 0), closing_minutes: Number(row.closing_minutes || 0), salary });
      setRows(current => [...current.filter(item => item.staff_number !== saved.staff_number), saved]);
    } catch (e) { setError(errorMessage(e)); }
  }
  return <main className="ledger"><div className="page-heading ledger-heading"><div><h1>Staff attendance</h1><p>Base pay is ₹150 for 3.5 hours. Late arrival reduces pay and late closing increases it.</p></div><input type="date" value={date} onChange={e => setDate(e.target.value)} /></div><section className="ledger-table"><div className="table-scroll"><table><thead><tr><th>Staff</th><th>Present</th><th>Late (min)</th><th>Closing (min)</th><th>Salary</th><th /></tr></thead><tbody>{staff.map(person => { const row = rows.find(item => item.staff_number === person.staff_number) || { staff_number: person.staff_number, late_minutes: 0, closing_minutes: 0, present: true }; const salary = Math.max(0, Math.round((150 * (3.5 + Number(row.closing_minutes || 0) / 60 - Number(row.late_minutes || 0) / 60) / 3.5) * 100)); return <tr key={person.staff_number}><td>{person.staff_number}</td><td><input type="checkbox" checked={row.present !== false} onChange={e => update(person.staff_number, 'present', e.target.checked)} /></td><td><input className="small-number" type="number" min="0" value={row.late_minutes || 0} onChange={e => update(person.staff_number, 'late_minutes', e.target.value)} /></td><td><input className="small-number" type="number" min="0" value={row.closing_minutes || 0} onChange={e => update(person.staff_number, 'closing_minutes', e.target.value)} /></td><td>{row.present === false ? '₹0.00' : money(salary)}</td><td><button className="outline" onClick={() => save(row)}>Save</button></td></tr>; })}</tbody></table></div></section>{error && <p className="error">{error}</p>}</main>;
}

function SignIn() {
  const [kind, setKind] = useState('staff');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const number = String(form.get('number') || '').trim();
    const adminEmail = String(form.get('email') || '').trim().toLowerCase();
    const email = kind === 'admin'
      ? adminEmail
      : number + '@staff.bakydesserthouse.com';
    try {
      if (kind === 'staff' && !/^\d{4,15}$/.test(number)) throw new Error('Enter a staff number of 4 to 15 digits.');
      if (kind === 'admin' && adminEmail !== 'bakydesserthouse@gmail.com') throw new Error('Enter the admin email address.');
      const { data, error } = await supabase.auth.signInWithPassword({ email, password: String(form.get('password')) });
      if (error) throw error;
      const { data: assignedRole, error: roleError } = await supabase.rpc('baky_my_role');
      if (roleError) {
        if (roleError.code === 'PGRST202') throw new Error('Admin setup is still pending in Supabase. Please apply the admin role migration.');
        throw roleError;
      }
      if (assignedRole !== kind) {
        await supabase.auth.signOut();
        throw new Error('This account does not have ' + kind + ' access.');
      }
      if (!data.session) throw new Error('Could not start a session.');
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <div className="center-panel signin"><span className="brand-icon"><CakeSlice size={24} /></span><h1>Sign in</h1><p>Access your shop workspace.</p>
    <div className="login-tabs"><button aria-pressed={kind === 'staff'} onClick={() => { setKind('staff'); setError(''); }}>Staff</button><button aria-pressed={kind === 'admin'} onClick={() => { setKind('admin'); setError(''); }}>Admin</button></div>
    <form onSubmit={submit}>
      {kind === 'admin' ? <label>Email<input name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder="bakydesserthouse@gmail.com" required /></label>
        : <label>Staff number<input name="number" type="text" inputMode="numeric" pattern="[0-9]{4,15}" autoComplete="username" required /></label>}
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </div>;
}

function StaffManager() {
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { listStaff().then(setStaff, failure => setError(errorMessage(failure))); }, []);
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const number = String(values.get('number')).trim();
    setBusy(true);
    setError('');
    try {
      await manageStaff('create', number, String(values.get('password')), String(values.get('name')));
      setStaff(await listStaff());
      setNotice('Staff account created');
      form.reset();
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  async function deactivate(number) {
    setBusy(true);
    setError('');
    try {
      await manageStaff('deactivate', number);
      setStaff(await listStaff());
      setNotice('Staff account deactivated');
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <main className="ledger"><div className="page-heading"><h1>Manage staff</h1><p>Create staff sign-ins and deactivate access.</p></div>
    <section className="ledger-table staff-card"><h2>Add staff member</h2><form onSubmit={submit}>
      <label>Staff name<input name="name" type="text" maxLength="80" required /></label>
      <label>Staff number<input name="number" type="text" inputMode="numeric" pattern="[0-9]{4,15}" required /></label>
      <label>Password<input name="password" type="password" minLength="8" autoComplete="new-password" required /></label>
      <button className="primary" disabled={busy}>Create staff login</button>
    </form></section>
    {error && <p className="error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <section className="ledger-table staff-card"><h2>Staff accounts</h2>
      {staff.map(person => <div className="detail-row" key={person.user_id}><span>{person.staff_number} · {person.active ? 'Active' : 'Inactive'}</span>
        {person.active && <button className="outline" disabled={busy} onClick={() => deactivate(person.staff_number)}>Deactivate</button>}</div>)}
    </section>
  </main>;
}

function Register({ menu, orders, expenses, today, staffName, demo, onSaved, onNavigate, onMenuProblem }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All items');
  const [cart, setCart] = useState([]);
  const [payment, setPayment] = useState('Cash');
  const [splitCash, setSplitCash] = useState('');
  const [splitPhonePe, setSplitPhonePe] = useState('');
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const orderPanel = useRef(null);
  const checkoutPanel = useRef(null);
  const availableCategories = ['All items', ...new Set(menu.map(item => item.category))];
  const visible = menu.filter(item => (category === 'All items' || item.category === category) && item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const validAmount = value => /^\d+(?:\.\d{1,2})?$/.test(value) && Number(value) > 0;
  const cashCents = Math.round(Number(splitCash) * 100);
  const phonePeCents = Math.round(Number(splitPhonePe) * 100);
  const splitValid = validAmount(splitCash) && validAmount(splitPhonePe) && cashCents + phonePeCents === total;

  useEffect(() => {
    if (!checkoutPanel.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setCheckoutVisible(entry.isIntersecting), { threshold: 0.1 });
    observer.observe(checkoutPanel.current);
    return () => observer.disconnect();
  }, []);

  function changeQuantity(product, delta) {
    setCart(items => {
      const match = items.find(item => item.id === product.id);
      if (!match) return [...items, { ...product, quantity: 1 }];
      return items.map(item => item.id === product.id ? { ...item, quantity: Math.min(99, item.quantity + delta) } : item).filter(item => item.quantity > 0);
    });
  }

  async function checkout() {
    if (!cart.length || saving) return;
    if (payment === 'Split' && !splitValid && !request.current) { setError('Cash and PhonePe amounts must be greater than zero and equal the order total.'); return; }
    request.current ??= { id: id(), created_at: new Date().toISOString(), sale_date: localDate(), items: cart, total, payment, payment_details: payment === 'Split' ? { cash: cashCents, online: phonePeCents } : null };
    setSaving(true);
    setError('');
    try {
      const saved = await saveOrder(request.current, demo);
      onSaved('orders', saved);
      setCart([]);
      setSplitCash('');
      setSplitPhonePe('');
      request.current = null;
    } catch (failure) {
      if (failure.code === 'P0001' || failure.code === '22023') request.current = null;
      setError(errorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  const locked = saving || Boolean(request.current);
  const retrying = Boolean(request.current) && !saving;
  const todayOrders = orders.filter(order => order.sale_date === today);
  const todaySales = todayOrders.reduce((sum, order) => sum + order.total, 0);
  const todayExpenses = expenses.filter(expense => expense.expense_date === today).reduce((sum, expense) => sum + expense.amount, 0);
  return <div className="register">
    <main className="catalog">
      <div className="page-heading pos-intro"><span className="eyebrow">BAKY DESSERT HOUSE</span><h1>Good {new Date(today + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' })}, {staffName}.</h1><p>Everything you need to run today’s cart.</p></div>
      <section className="sales-card" aria-label="Today's sales"><div className="sales-card-top"><span>Today's sales</span><span className="sales-card-date">{formatDate(today)}</span></div><strong>{money(todaySales)}</strong><div className="sales-card-bottom"><span>{todayOrders.length} orders today</span><span>Expenses {money(todayExpenses)}</span></div></section>
      <div className="quick-actions"><button onClick={() => onNavigate('Orders')}><Receipt size={17} /> Orders</button><button onClick={() => onNavigate('Expenses')}><Plus size={17} /> Add expense</button><button onClick={() => onNavigate('Daily Summary')}><ChartColumn size={17} /> Summary</button></div>
      <div className="pos-section-heading"><div><span className="eyebrow">POINT OF SALE</span><h2>Menu</h2></div><span>{menu.length} items</span></div>
      <div className="menu-heading"><h2>Menu</h2><label className="search"><Search size={17} /><input placeholder="Search menu…" aria-label="Search menu" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
      <div className="filters" aria-label="Menu categories">
        {availableCategories.map(name => { const Icon = categories[name] || LayoutGrid; return <button key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Icon size={16} />{name}</button>; })}
      </div>
      {visible.length ? <div className="products">{visible.map(product => <button className="product" key={product.id} onClick={() => changeQuantity(product, 1)} disabled={locked} aria-label={'Add ' + product.name + ' for ' + money(product.price)}>
        <div className="product-description"><small>{product.category}</small><strong>{product.name}</strong><div><span>{money(product.price)}</span><span className="add"><Plus size={17} /></span></div></div>
      </button>)}</div> : <Empty icon={Search} title={menu.length ? 'No matching items' : 'No products yet'}>{menu.length ? 'Try another search or category.' : <button className="outline" onClick={onMenuProblem}>Menu setup</button>}</Empty>}
    </main>

    <aside className="order-panel" ref={orderPanel} aria-label="Current order">
      <div className="order-heading"><span className="order-icon"><ShoppingBag size={20} /></span><div><h2>Current order</h2><p>{count} {count === 1 ? 'item' : 'items'}</p></div>{cart.length > 0 && <button className="text-button" disabled={locked} onClick={() => setCart([])}>Clear</button>}</div>
      <div className="order-items">
        {!cart.length ? <Empty icon={ShoppingBag} title="Your order is empty">Select an item from the menu<br />to add it to this order.</Empty> : cart.map(item => <div className="cart-row" key={item.id}>
          <div className="cart-item-name"><strong>{item.name}</strong></div>
          <div className="cart-actions"><strong className="cart-price">{money(item.price * item.quantity)}</strong><div className="quantity">
            <button aria-label={'Remove one ' + item.name} disabled={locked} onClick={() => changeQuantity(item, -1)}><Minus size={13} /></button><span>{item.quantity}</span>
            <button aria-label={'Add one ' + item.name} disabled={locked || item.quantity === 99} onClick={() => changeQuantity(item, 1)}><Plus size={13} /></button>
          </div></div></div>)}
      </div>
      <div className="checkout" ref={checkoutPanel}>
        <div className="total"><strong>Total</strong><strong>{money(total)}</strong></div>
        <p>Payment method</p>
        <div className="methods">{payments.map(({ name, icon: Icon }) => <button key={name} disabled={locked} aria-pressed={payment === name} onClick={() => { setPayment(name); setError(''); }}><Icon size={17} />{name}</button>)}</div>{payment === 'Split' && <div className="split-fields"><label>Cash (₹)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={splitCash} disabled={locked} onChange={event => setSplitCash(event.target.value)} placeholder="0.00" /></label><label>PhonePe (₹)<input type="number" inputMode="decimal" min="0.01" step="0.01" value={splitPhonePe} disabled={locked} onChange={event => setSplitPhonePe(event.target.value)} placeholder="0.00" /></label><small className={splitValid ? 'split-valid' : ''}>{splitValid ? 'Amounts match the total' : `Enter amounts totaling ${money(total)}`}</small></div>}
        {error && <div className="error" role="alert">{error}{retrying && " Retry to confirm whether the order was saved."}</div>}
        <button className="primary pay" disabled={!cart.length || saving || (payment === 'Split' && !splitValid && !retrying)} onClick={checkout}>{saving ? 'Recording…' : retrying ? 'Retry order' : 'Complete order'}</button>
      </div>
    </aside>
    {cart.length > 0 && !checkoutVisible && <button className="primary mobile-cart" onClick={() => checkoutPanel.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><ShoppingBag size={18} /> View order · {money(total)}</button>}
  </div>;
}

function Modal({ title, children, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onClose(); }} aria-labelledby="dialog-title"><header><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button></header>{children}</dialog>;
}

function DailySummary({ orders, expenses, today }) {
  const [date, setDate] = useState(today);
  const [downloadError, setDownloadError] = useState('');
  const dailyOrders = orders.filter(order => order.sale_date === date);
  const dailyExpenses = expenses.filter(expense => expense.expense_date === date);
  const sales = dailyOrders.reduce((sum, order) => sum + order.total, 0);
  const cost = dailyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  async function downloadReport() {
    setDownloadError('');
    try { await downloadDailyImage(date, dailyOrders, dailyExpenses); } catch (error) { setDownloadError(errorMessage(error)); }
  }

  return <main className="ledger">
    <div className="page-heading ledger-heading">
      <div><h1>Daily Summary</h1><p>Review sales and recorded expenses for a business day.</p></div>
      <div className="report-actions"><input aria-label="Business date" type="date" value={date} onChange={event => setDate(event.target.value || today)} /><button className="primary" onClick={downloadReport}><Download size={17} />Download image</button></div>
    </div>
    <div className="summary daily-metrics">
      <div><span>Sales</span><strong>{money(sales)}</strong><small>{dailyOrders.length} {dailyOrders.length === 1 ? 'order' : 'orders'}</small></div>
      <div><span>Expenses</span><strong>{money(cost)}</strong><small>{dailyExpenses.length} {dailyExpenses.length === 1 ? 'entry' : 'entries'}</small></div>
      <div><span>Sales less expenses</span><strong>{money(sales - cost)}</strong></div>
    </div>
    {downloadError && <p className="error" role="alert">{downloadError}</p>}
    <section className="ledger-table" aria-labelledby="payments-heading">
      <header><h2 id="payments-heading">Sales by payment method</h2></header>
      {payments.map(({ name }) => <div className="detail-row" key={name}>
        <span>{name}</span><strong>{money(dailyOrders.filter(order => order.payment === name).reduce((sum, order) => sum + order.total, 0))}</strong>
      </div>)}
    </section>
  </main>;
}

function MonthlySummary({ orders, expenses, today }) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const monthlyOrders = orders.filter(order => order.sale_date?.startsWith(month));
  const monthlyExpenses = expenses.filter(expense => expense.expense_date?.startsWith(month));
  const sales = monthlyOrders.reduce((sum, order) => sum + order.total, 0);
  const cost = monthlyExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const days = [...new Set([...monthlyOrders.map(order => order.sale_date), ...monthlyExpenses.map(expense => expense.expense_date)])].sort().reverse();
  return <main className="ledger"><div className="page-heading ledger-heading"><div><h1>Monthly Summary</h1><p>Sales, expenses, and daily totals for the selected month.</p></div><input aria-label="Business month" type="month" value={month} onChange={event => setMonth(event.target.value)} /></div><div className="summary daily-metrics"><div><span>Sales</span><strong>{money(sales)}</strong><small>{monthlyOrders.length} orders</small></div><div><span>Expenses</span><strong>{money(cost)}</strong><small>{monthlyExpenses.length} entries</small></div><div><span>Sales less expenses</span><strong>{money(sales - cost)}</strong></div></div><section className="ledger-table"><header><h2>Daily breakdown</h2></header>{days.length ? days.map(date => { const daySales = monthlyOrders.filter(order => order.sale_date === date).reduce((sum, order) => sum + order.total, 0); const dayCost = monthlyExpenses.filter(expense => expense.expense_date === date).reduce((sum, expense) => sum + expense.amount, 0); return <div className="detail-row" key={date}><span>{date}</span><span>Sales {money(daySales)} · Expenses {money(dayCost)}</span><strong>{money(daySales - dayCost)}</strong></div>; }) : <p className="empty-menu">No entries for this month.</p>}</section></main>;
}

function Ledger({ type, data, today, demo, onSaved }) {
  const orders = type === 'orders';
  const heading = orders ? 'Orders' : 'Expenses';
  const [date, setDate] = useState(today);
  const [active, setActive] = useState(null);
  const [creating, setCreating] = useState(false);
  const records = data.filter(record => (orders ? record.sale_date : record.expense_date) === date);
  const total = records.reduce((sum, record) => sum + (orders ? record.total : record.amount), 0);
  return <main className="ledger">
    <div className="page-heading ledger-heading"><div><h1>{heading}</h1><p>{orders ? 'Review completed sales by business day.' : 'Record and review your daily shop expenses.'}</p></div>
      {!orders && <button className="primary" onClick={() => setCreating(true)}><Plus size={18} /> Add expense</button>}</div>
    <div className="summary"><div><span>{orders ? 'Daily sales' : 'Daily expenses'}</span><strong>{money(total)}</strong></div><div><span>{orders ? 'Orders recorded' : 'Expenses recorded'}</span><strong>{records.length}</strong></div></div>
    <section className="ledger-table"><header><h2>{orders ? 'Order history' : 'Expense log'}</h2><input aria-label="Business date" type="date" required value={date} onChange={event => setDate(event.target.value)} /></header>
      {records.length ? <div className="table-scroll"><table><thead><tr><th>{orders ? 'Order' : 'Description'}</th><th>{orders ? 'Payment' : 'Category'}</th><th>Amount</th></tr></thead><tbody>{records.map(record => <tr key={record.id}>
        <td><button className="text-button" onClick={() => setActive(record)}>{orders ? orderNumber(record) : record.description}</button></td><td>{orders ? record.payment : `${record.category} · ${paidByName(record.paid_by)}`}</td><td>{money(orders ? record.total : record.amount)}</td>
      </tr>)}</tbody></table></div> : <Empty icon={orders ? Receipt : Wallet} title={'No ' + heading.toLowerCase() + ' for this date'}>{orders ? 'Completed orders will appear here.' : 'Use Add expense to log a shop cost.'}</Empty>}
    </section>
    {creating && <ExpenseForm date={date || today} demo={demo} onClose={() => setCreating(false)} onSave={record => { onSaved('expenses', record); setDate(record.expense_date); setCreating(false); }} />}
    {active && <Modal title={orders ? 'Order ' + orderNumber(active) : active.description} onClose={() => setActive(null)}>
      <p>{formatDate(orders ? active.sale_date : active.expense_date)} · {orders ? active.payment : `${active.category} · Paid by ${paidByName(active.paid_by)}`}</p>
      {orders && active.items.map(item => <div key={item.id} className="detail-row"><span>{item.quantity} × {item.name}</span><strong>{money(item.quantity * item.price)}</strong></div>)}
      <div className="detail-row"><strong>Total</strong><strong>{money(orders ? active.total : active.amount)}</strong></div>
    </Modal>}
  </main>;
}

function ExpenseForm({ date, demo, onClose, onSave }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const expenseId = useRef(id());
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = String(form.get('description')).trim();
    if (!description) { setError('Enter an expense description.'); return; }
    setBusy(true);
    setError('');
    try {
      onSave(await saveExpense({
        id: expenseId.current, description, amount: Math.round(Number(form.get('amount')) * 100),
        category: form.get('category'), paid_by: form.get('paid_by'), expense_date: form.get('date'),
      }, demo));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <Modal title="Add expense" onClose={() => { if (!busy) onClose(); }}><form onSubmit={submit}>
    <label>Description<input name="description" placeholder="e.g. Butter and flour" required maxLength="120" /></label>
    <label>Category<select name="category">{expenseCategories.map(category => <option key={category}>{category}</option>)}</select></label><label>Paid by<select name="paid_by"><option>Dharun</option><option>Aravinth</option></select></label>
    <div className="form-row"><label>Amount ({currency})<input name="amount" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required /></label><label>Date<input name="date" type="date" defaultValue={date} max={localDate()} required /></label></div>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</button>
  </form></Modal>;
}

createRoot(document.getElementById('root')).render(<App />);
