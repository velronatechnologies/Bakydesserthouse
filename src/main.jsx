import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, Banknote, CalendarDays, CakeSlice, ChevronRight, Cookie, CreditCard, CupSoda, LayoutGrid, LogOut, Minus, Plus, Receipt, Search, ShoppingBag, Wallet, X } from 'lucide-react';
import { configurationError, currency, loadData, localDate, money, saveExpense, saveOrder, supabase } from './data';
import './styles.css';

const views = [
  { name: 'Point of Sale', icon: LayoutGrid },
  { name: 'Orders', icon: Receipt },
  { name: 'Expenses', icon: Wallet },
];
const categories = { Cookies: Cookie, Cakes: CakeSlice, Brownies: Cookie, Drinks: CupSoda };
const expenseCategories = ['Ingredients', 'Packaging', 'Transport', 'Utilities', 'Other'];
const payments = [{ name: 'Cash', icon: Banknote }, { name: 'Card', icon: CreditCard }, { name: 'Other', icon: Wallet }];
const id = () => crypto.randomUUID();
const orderNumber = order => '#' + order.id.slice(0, 8).toUpperCase();
const addRecord = (records, record) => [record, ...records.filter(item => item.id !== record.id)];
const errorMessage = error => error?.message || 'Something went wrong. Please try again.';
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
  const [demo, setDemo] = useState(!supabase);
  const [session, setSession] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [version, retry] = useState(0);
  const [help, setHelp] = useState(false);
  const [today, setToday] = useState(localDate);
  const canLoad = demo || Boolean(session);
  const dataset = demo ? 'demo' : session?.user.id;

  useEffect(() => {
    const timer = setInterval(() => setToday(localDate()), 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, current) => setSession(current));
    return () => listener.subscription.unsubscribe();
  }, []);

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

  return <div className="app">
    <aside className="sidebar">
      <Brand />
      <nav aria-label="Workspace">
        <p>WORKSPACE</p>
        {views.map(({ name, icon: Icon }) => <button key={name} aria-current={view === name ? 'page' : undefined} onClick={() => setView(name)}><Icon size={18} />{name}{view === name && <ChevronRight size={15} className="nav-arrow" />}</button>)}
      </nav>
      <div className="sidebar-foot">
        <span className="avatar">B</span><div><strong>Baky Dessert House</strong><small>{demo ? 'Demo workspace' : 'Shop workspace'}</small></div>
      </div>
    </aside>

    <div className="workspace">
      <header className="topbar">
        <div className="crumb"><span>Workspace</span><ChevronRight size={14} /><strong>{view}</strong></div>
        <div className="top-actions"><span className="today"><CalendarDays size={16} />{formatDate(today)}</span>
          {demo ? <span className="status"><i />Demo mode</span> : <span className="status"><i />{ready ? 'Connected' : 'Supabase'}</span>}
          {supabase && demo && <button className="outline compact" onClick={() => { setDemo(false); setError(''); }}>Live workspace</button>}
          {supabase && !demo && session && <button className="icon-button" aria-label="Sign out" onClick={async () => { const { error } = await supabase.auth.signOut(); if (error) setNotice(error.message); }}><LogOut size={18} /></button>}
        </div>
      </header>

      {configurationError ? <div className="center-panel"><h1>Connection needs setup</h1><p>Set both Supabase values and restart the app.</p></div>
      : !canLoad ? <SignIn onDemo={() => setDemo(true)} />
      : !ready ? <div className="center-panel" role={error ? 'alert' : 'status'}><h1>{error ? 'Couldn’t load the workspace' : 'Loading workspace…'}</h1>
        {error && <><p>{error}</p><button className="primary" onClick={() => retry(version + 1)}>Retry</button>{supabase && !demo && <button className="outline" onClick={() => { setError(''); setDemo(true); }}>Open demo</button>}</>}
      </div>
      : <div hidden={view !== 'Point of Sale'}><Register key={dataset} menu={data.menu} demo={demo} onSaved={onSaved} onMenuProblem={() => setHelp(true)} /></div>}
      {ready && view === 'Orders' && <Ledger type="orders" data={data.orders} today={today} />}
      {ready && view === 'Expenses' && <Ledger type="expenses" data={data.expenses} today={today} demo={demo} onSaved={onSaved} />}
    </div>
    {notice && <div className="toast" role="status">{notice}</div>}
    {help && <Modal title="Menu setup" onClose={() => setHelp(false)}><p>Add active products in the Supabase catalog to take orders.</p></Modal>}
  </div>;
}

function SignIn({ onDemo }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: String(form.get('email')).trim(), password: String(form.get('password')) });
      if (error) throw error;
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <div className="center-panel signin"><span className="brand-icon"><CakeSlice size={24} /></span><h1>Staff sign in</h1><p>Sign in to record sales and expenses in your shop workspace.</p>
    <form onSubmit={submit}><label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <button className="outline" onClick={onDemo}>Explore demo <ArrowRight size={16} /></button>
  </div>;
}

function Register({ menu, demo, onSaved, onMenuProblem }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All items');
  const [cart, setCart] = useState([]);
  const [payment, setPayment] = useState('Cash');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(null);
  const orderPanel = useRef(null);
  const availableCategories = ['All items', ...new Set(menu.map(item => item.category))];
  const visible = menu.filter(item => (category === 'All items' || item.category === category) && item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);

  function changeQuantity(product, delta) {
    setCart(items => {
      const match = items.find(item => item.id === product.id);
      if (!match) return [...items, { ...product, quantity: 1 }];
      return items.map(item => item.id === product.id ? { ...item, quantity: Math.min(99, item.quantity + delta) } : item).filter(item => item.quantity > 0);
    });
  }

  async function checkout() {
    if (!cart.length || saving) return;
    request.current ??= { id: id(), created_at: new Date().toISOString(), sale_date: localDate(), items: cart, total, payment };
    setSaving(true);
    setError('');
    try {
      const saved = await saveOrder(request.current, demo);
      onSaved('orders', saved);
      setCart([]);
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
  return <div className="register">
    <main className="catalog">
      <div className="page-heading"><h1>Point of Sale</h1><p>Select treats and drinks to start an order.</p></div>
      <div className="menu-banner"><div><CakeSlice size={18} /><span>BAKY DESSERT HOUSE</span></div><strong>Freshly baked favorites</strong><Cookie className="banner-cookie" size={136} strokeWidth={0.7} /></div>
      <div className="menu-heading"><h2>Menu</h2><label className="search"><Search size={17} /><input placeholder="Search menu…" aria-label="Search menu" value={search} onChange={event => setSearch(event.target.value)} /></label></div>
      <div className="filters" aria-label="Menu categories">
        {availableCategories.map(name => { const Icon = categories[name] || LayoutGrid; return <button key={name} aria-pressed={category === name} onClick={() => setCategory(name)}><Icon size={16} />{name}</button>; })}
      </div>
      {visible.length ? <div className="products">{visible.map(product => <button className="product" key={product.id} onClick={() => changeQuantity(product, 1)} disabled={locked} aria-label={'Add ' + product.name + ' for ' + money(product.price)}>
        <Photo product={product} /><div className="product-description"><small>{product.category}</small><strong>{product.name}</strong><div><span>{money(product.price)}</span><span className="add"><Plus size={17} /></span></div></div>
      </button>)}</div> : <Empty icon={Search} title={menu.length ? 'No matching items' : 'No products yet'}>{menu.length ? 'Try another search or category.' : <button className="outline" onClick={onMenuProblem}>Menu setup</button>}</Empty>}
    </main>

    <aside className="order-panel" ref={orderPanel} aria-label="Current order">
      <div className="order-heading"><span className="order-icon"><ShoppingBag size={20} /></span><div><h2>Current order</h2><p>{count} {count === 1 ? 'item' : 'items'}</p></div>{cart.length > 0 && <button className="text-button" disabled={locked} onClick={() => setCart([])}>Clear</button>}</div>
      <div className="order-items">
        {!cart.length ? <Empty icon={ShoppingBag} title="Your order is empty">Select an item from the menu<br />to add it to this order.</Empty> : cart.map(item => <div className="cart-row" key={item.id}>
          <Photo product={item} /><div><strong>{item.name}</strong><span>{money(item.price * item.quantity)}</span></div><div className="quantity">
          <button aria-label={'Remove one ' + item.name} disabled={locked} onClick={() => changeQuantity(item, -1)}><Minus size={13} /></button><span>{item.quantity}</span>
          <button aria-label={'Add one ' + item.name} disabled={locked || item.quantity === 99} onClick={() => changeQuantity(item, 1)}><Plus size={13} /></button>
          </div></div>)}
      </div>
      <div className="checkout">
        <div className="total"><strong>Total</strong><strong>{money(total)}</strong></div>
        <p>Payment method</p>
        <div className="methods">{payments.map(({ name, icon: Icon }) => <button key={name} disabled={locked} aria-pressed={payment === name} onClick={() => setPayment(name)}><Icon size={17} />{name}</button>)}</div>
        {error && <div className="error" role="alert">{error}{retrying && " Retry to confirm whether the order was saved."}</div>}
        <button className="primary pay" disabled={!cart.length || saving} onClick={checkout}><span>{saving ? 'Recording…' : retrying ? 'Retry order' : 'Complete order'}</span><ArrowRight size={17} /></button>
      </div>
    </aside>
    {cart.length > 0 && <button className="primary mobile-cart" onClick={() => orderPanel.current?.scrollIntoView({ behavior: 'smooth' })}><ShoppingBag size={18} /> View order · {money(total)}</button>}
  </div>;
}

function Modal({ title, children, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); onClose(); }} aria-labelledby="dialog-title"><header><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20} /></button></header>{children}</dialog>;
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
        <td><button className="text-button" onClick={() => setActive(record)}>{orders ? orderNumber(record) : record.description}</button></td><td>{orders ? record.payment : record.category}</td><td>{money(orders ? record.total : record.amount)}</td>
      </tr>)}</tbody></table></div> : <Empty icon={orders ? Receipt : Wallet} title={'No ' + heading.toLowerCase() + ' for this date'}>{orders ? 'Completed orders will appear here.' : 'Use Add expense to log a shop cost.'}</Empty>}
    </section>
    {creating && <ExpenseForm date={date || today} demo={demo} onClose={() => setCreating(false)} onSave={record => { onSaved('expenses', record); setDate(record.expense_date); setCreating(false); }} />}
    {active && <Modal title={orders ? 'Order ' + orderNumber(active) : active.description} onClose={() => setActive(null)}>
      <p>{formatDate(orders ? active.sale_date : active.expense_date)} · {orders ? active.payment : active.category}</p>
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
        category: form.get('category'), expense_date: form.get('date'),
      }, demo));
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setBusy(false);
    }
  }
  return <Modal title="Add expense" onClose={() => { if (!busy) onClose(); }}><form onSubmit={submit}>
    <label>Description<input name="description" placeholder="e.g. Butter and flour" required maxLength="120" /></label>
    <label>Category<select name="category">{expenseCategories.map(category => <option key={category}>{category}</option>)}</select></label>
    <div className="form-row"><label>Amount ({currency})<input name="amount" type="number" inputMode="decimal" min="0.01" max="1000000" step="0.01" required /></label><label>Date<input name="date" type="date" defaultValue={date} max={localDate()} required /></label></div>
    {error && <p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</button>
  </form></Modal>;
}

createRoot(document.getElementById('root')).render(<App />);
