
/* ============================================================
   STEELWORKS IMS — Main Application Script
   ============================================================ */

// ── Utility: simple hash (FNV-1a 32-bit, good enough for demo)
const hashPassword = (str) => {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16);
};

// ── Storage helpers
const store = {
  get: (k, def = null) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ── State
let currentUser = null;
let editingId = null;
let orderingId = null;
let openHistoryId = null;
let searchHistory = store.get('sw_search_history', []);

// ── Seed default users if not present
const initUsers = () => {
  if (!store.get('sw_users')) {
    store.set('sw_users', [
      { username: 'admin',    passwordHash: hashPassword('admin123'), role: 'admin' },
      { username: 'employee', passwordHash: hashPassword('emp123'),   role: 'employee' },
    ]);
  }
};

// ── Seed demo inventory if empty
const initInventory = () => {
  if (!store.get('sw_inventory')) {
    store.set('sw_inventory', [
      { id: 1, name: 'Steel Rod 10mm',      category: 'Steel',    qty: 150, price: 4.50,  orders: [] },
      { id: 2, name: 'Aluminum Sheet 2mm',  category: 'Aluminum', qty:   8, price: 12.00, orders: [] },
      { id: 3, name: 'Copper Wire 1.5mm',   category: 'Copper',   qty:  60, price: 8.75,  orders: [] },
      { id: 4, name: 'Iron Pipe 25mm',       category: 'Iron',     qty:   5, price: 6.20,  orders: [] },
      { id: 5, name: 'Steel Plate 5mm',      category: 'Steel',    qty: 200, price: 18.00, orders: [] },
      { id: 6, name: 'Aluminum Bar 20mm',    category: 'Aluminum', qty:   9, price: 9.40,  orders: [] },
    ]);
  }
};

// ── Orders log (global)
const getOrders = () => store.get('sw_orders', []);
const saveOrders = (o) => store.set('sw_orders', o);

// ── Toast notification system
const toast = (msg, type = 'info', duration = 3500) => {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const icons = { success: '✓', error: '✕', warn: '⚠', info: 'ℹ' };
  el.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add('toast-exit');
    setTimeout(() => el.remove(), 300);
  }, duration);
};

// ── Navigate between pages
const showPage = (pageId) => {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`page-${pageId}`)?.classList.add('active');
  document.querySelector(`.nav-item[data-page="${pageId}"]`)?.classList.add('active');
  const titles = { dashboard: 'Dashboard', inventory: 'Inventory', 'add-product': 'Add Product', orders: 'Order History' };
  document.getElementById('page-title').textContent = titles[pageId] || pageId;
  if (pageId === 'dashboard') renderDashboard();
  if (pageId === 'inventory') renderInventory();
  if (pageId === 'orders')    renderOrderHistory();
  // Close sidebar on mobile
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebar-overlay').classList.remove('open');
};

// ── Login
const doLogin = () => {
  const uname = document.getElementById('login-username').value.trim();
  const pass  = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  const errMsg = document.getElementById('login-error-msg');
  const users = store.get('sw_users', []);
  const user = users.find(u => u.username === uname && u.passwordHash === hashPassword(pass));
  if (!user) {
    errMsg.textContent = 'Invalid username or password. Please try again.';
    errEl.classList.add('visible');
    document.getElementById('login-password').value = '';
    return;
  }
  errEl.classList.remove('visible');
  currentUser = user;
  store.set('sw_session', user);
  applyRoleUI();
  document.getElementById('login-page').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  showPage('dashboard');
  toast(`Welcome back, ${user.username}!`, 'success');
};

// ── Logout
const doLogout = () => {
  currentUser = null;
  store.set('sw_session', null);
  document.getElementById('login-page').style.display = '';
  document.getElementById('app').style.display = 'none';
  document.getElementById('login-username').value = '';
  document.getElementById('login-password').value = '';
};

// ── Apply role-based UI restrictions
const applyRoleUI = () => {
  if (!currentUser) return;
  const isAdmin = currentUser.role === 'admin';
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = isAdmin ? '' : 'none';
  });
  const av = document.getElementById('user-avatar');
  av.textContent = currentUser.username[0].toUpperCase();
  document.getElementById('user-display-name').textContent = currentUser.username;
  document.getElementById('user-display-role').textContent = isAdmin ? 'Administrator' : 'Employee';
};

// ── Render Dashboard
const renderDashboard = () => {
  const inv = store.get('sw_inventory', []);
  const orders = getOrders();
  const lowItems = inv.filter(p => p.qty <= 10);
  const categories = [...new Set(inv.map(p => p.category))];
  const totalQty = inv.reduce((s, p) => s + p.qty, 0);

  document.getElementById('stat-total').textContent = inv.length;
  document.getElementById('stat-total-qty').textContent = `${totalQty.toLocaleString()} units in stock`;
  document.getElementById('stat-low').textContent = lowItems.length;
  document.getElementById('stat-orders').textContent = orders.length;
  document.getElementById('stat-orders-sub').textContent = orders.length > 0
    ? `Last: ${fmtDate(orders[orders.length - 1].timestamp)}`
    : 'No orders yet';
  document.getElementById('stat-cats').textContent = categories.length;

  // Low stock badge
  const badge = document.getElementById('low-stock-badge');
  if (lowItems.length > 0) {
    badge.textContent = lowItems.length;
    badge.style.display = '';
  } else {
    badge.style.display = 'none';
  }

  // Low stock list
  const lsSection = document.getElementById('low-stock-section');
  const lsList = document.getElementById('low-stock-list');
  if (lowItems.length > 0) {
    lsSection.style.display = '';
    lsList.innerHTML = lowItems.map(p => `
      <div class="low-stock-item">
        <div>
          <div class="low-stock-name">${esc(p.name)}</div>
          <div class="low-stock-meta">${p.category}</div>
        </div>
        <span class="badge-danger">${p.qty} left</span>
      </div>`).join('');
  } else {
    lsSection.style.display = 'none';
  }

  // Recent orders
  const recentEl = document.getElementById('recent-orders-list');
  const recent = [...orders].reverse().slice(0, 8);
  if (recent.length === 0) {
    recentEl.innerHTML = '<div class="empty-state"><div class="icon">🧾</div><p>No orders yet.</p></div>';
  } else {
    recentEl.innerHTML = recent.map(o => `
      <div class="order-row">
        <span style="font-weight:500">${esc(o.productName)}</span>
        <span class="badge-success">−${o.qty} units</span>
        <span class="order-time">${fmtDate(o.timestamp)}</span>
      </div>`).join('');
  }
};

// ── Render Inventory
const renderInventory = (filterText = '', filterCat = '') => {
  const inv = store.get('sw_inventory', []);
  const tbody = document.getElementById('inventory-table-body');
  const isAdmin = currentUser?.role === 'admin';

  const filtered = inv.filter(p => {
    const matchText = !filterText || p.name.toLowerCase().includes(filterText.toLowerCase());
    const matchCat  = !filterCat  || p.category === filterCat;
    return matchText && matchCat;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="icon">📦</div><p>No products match your search.</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((p, i) => {
    const isLow = p.qty <= 10;
    const isOpen = openHistoryId === p.id;
    const historyRows = isOpen ? buildHistoryHTML(p) : '';
    return `
      <tr>
        <td class="td-mono">${i + 1}</td>
        <td style="font-weight:500">${esc(p.name)}</td>
        <td><span class="cat-badge cat-${p.category}">${p.category}</span></td>
        <td class="${isLow ? 'stock-low' : 'stock-ok'}">${p.qty}</td>
        <td class="td-mono">$${p.price.toFixed(2)}</td>
        <td>${isLow
          ? '<span class="badge-danger">LOW STOCK</span>'
          : '<span class="badge-success">In Stock</span>'}</td>
        <td>
          <div class="action-btns">
            <button class="btn-icon order" onclick="openOrderModal(${p.id})" title="Order">📋</button>
            <button class="btn-icon" onclick="toggleHistory(${p.id})" title="History">📜</button>
            ${isAdmin ? `<button class="btn-icon edit" onclick="openEditModal(${p.id})" title="Edit">✏️</button>` : ''}
            ${isAdmin ? `<button class="btn-icon delete" onclick="deleteProduct(${p.id})" title="Delete">🗑️</button>` : ''}
          </div>
        </td>
      </tr>
      ${isOpen ? `<tr class="history-row"><td colspan="7">${historyRows}</td></tr>` : ''}`;
  }).join('');
};

// ── Build per-product order history HTML
const buildHistoryHTML = (p) => {
  const productOrders = getOrders().filter(o => o.productId === p.id).reverse();
  if (productOrders.length === 0) {
    return `<div class="history-inner"><span class="no-history">No orders for this product yet.</span></div>`;
  }
  return `<div class="history-inner">
    <div class="history-title">📜 Order History — ${esc(p.name)}</div>
    ${productOrders.map(o => `
      <div class="history-entry">
        <span class="qty">−${o.qty} units</span>
        <span>Ordered by ${esc(o.user)}</span>
        <span class="ts">${fmtDate(o.timestamp)}</span>
      </div>`).join('')}
  </div>`;
};

// ── Toggle inline history
const toggleHistory = (id) => {
  openHistoryId = openHistoryId === id ? null : id;
  renderInventory(
    document.getElementById('search-input').value,
    document.getElementById('category-filter').value
  );
};

// ── Edit modal
const openEditModal = (id) => {
  const inv = store.get('sw_inventory', []);
  const p = inv.find(x => x.id === id);
  if (!p) return;
  editingId = id;
  document.getElementById('edit-name').value = p.name;
  document.getElementById('edit-category').value = p.category;
  document.getElementById('edit-qty').value = p.qty;
  document.getElementById('edit-price').value = p.price;
  document.getElementById('edit-modal').classList.add('open');
};

const closeEditModal = () => {
  document.getElementById('edit-modal').classList.remove('open');
  editingId = null;
};

const saveEdit = () => {
  const inv = store.get('sw_inventory', []);
  const idx = inv.findIndex(x => x.id === editingId);
  if (idx === -1) return;
  const name  = document.getElementById('edit-name').value.trim();
  const cat   = document.getElementById('edit-category').value;
  const qty   = parseInt(document.getElementById('edit-qty').value);
  const price = parseFloat(document.getElementById('edit-price').value);
  if (!name || isNaN(qty) || qty < 0 || isNaN(price) || price < 0) {
    toast('Please fill all fields correctly.', 'error'); return;
  }
  inv[idx] = { ...inv[idx], name, category: cat, qty, price };
  store.set('sw_inventory', inv);
  closeEditModal();
  renderInventory(
    document.getElementById('search-input').value,
    document.getElementById('category-filter').value
  );
  renderDashboard();
  toast('Product updated successfully.', 'success');
};

// ── Delete product (admin only)
const deleteProduct = (id) => {
  if (!confirm('Are you sure you want to delete this product?')) return;
  let inv = store.get('sw_inventory', []);
  inv = inv.filter(p => p.id !== id);
  store.set('sw_inventory', inv);
  renderInventory(
    document.getElementById('search-input').value,
    document.getElementById('category-filter').value
  );
  renderDashboard();
  toast('Product deleted.', 'warn');
};

// ── Order modal
const openOrderModal = (id) => {
  const inv = store.get('sw_inventory', []);
  const p = inv.find(x => x.id === id);
  if (!p) return;
  orderingId = id;
  document.getElementById('order-product-name').textContent = p.name;
  document.getElementById('order-available').textContent = p.qty;
  document.getElementById('order-qty').value = '';
  document.getElementById('order-modal').classList.add('open');
};

const closeOrderModal = () => {
  document.getElementById('order-modal').classList.remove('open');
  orderingId = null;
};

const confirmOrder = () => {
  const qty = parseInt(document.getElementById('order-qty').value);
  if (!qty || qty <= 0) { toast('Enter a valid quantity.', 'error'); return; }
  let inv = store.get('sw_inventory', []);
  const idx = inv.findIndex(p => p.id === orderingId);
  if (idx === -1) return;
  if (qty > inv[idx].qty) {
    toast(`Only ${inv[idx].qty} units available.`, 'error'); return;
  }
  inv[idx].qty -= qty;
  if (!inv[idx].orders) inv[idx].orders = [];
  const orderEntry = { qty, user: currentUser.username, timestamp: new Date().toISOString() };
  inv[idx].orders.unshift(orderEntry);
  store.set('sw_inventory', inv);
  // Save to global orders log
  const orders = getOrders();
  orders.push({ id: Date.now(), productId: orderingId, productName: inv[idx].name, qty, user: currentUser.username, timestamp: new Date().toISOString() });
  saveOrders(orders);
  closeOrderModal();
  renderInventory(
    document.getElementById('search-input').value,
    document.getElementById('category-filter').value
  );
  renderDashboard();
  toast(`Order placed: ${qty} × ${inv[idx].name}`, 'success');
  if (inv[idx].qty <= 10) {
    setTimeout(() => toast(`⚠ ${inv[idx].name} is now low on stock (${inv[idx].qty} left)!`, 'warn', 5000), 500);
  }
};

// ── Add product
const addProduct = () => {
  const name  = document.getElementById('add-name').value.trim();
  const cat   = document.getElementById('add-category').value;
  const qty   = parseInt(document.getElementById('add-qty').value);
  const price = parseFloat(document.getElementById('add-price').value);
  if (!name || isNaN(qty) || qty < 0 || isNaN(price) || price < 0) {
    toast('Please fill all fields correctly.', 'error'); return;
  }
  const inv = store.get('sw_inventory', []);
  const newId = inv.length > 0 ? Math.max(...inv.map(p => p.id)) + 1 : 1;
  inv.push({ id: newId, name, category: cat, qty, price, orders: [] });
  store.set('sw_inventory', inv);
  document.getElementById('add-name').value = '';
  document.getElementById('add-qty').value = '';
  document.getElementById('add-price').value = '';
  toast(`"${name}" added to inventory.`, 'success');
  renderDashboard();
};

// ── Render Order History page
const renderOrderHistory = () => {
  const orders = getOrders().reverse();
  const el = document.getElementById('order-list');
  if (orders.length === 0) {
    el.innerHTML = '<div class="empty-state"><div class="icon">🧾</div><p>No orders placed yet.</p></div>';
    return;
  }
  el.innerHTML = orders.map(o => `
    <div class="order-card">
      <div class="order-card-icon">📦</div>
      <div class="order-card-body">
        <div class="order-card-name">${esc(o.productName)}</div>
        <div class="order-card-meta">by ${esc(o.user)} · ${fmtDate(o.timestamp)}</div>
      </div>
      <div class="order-card-qty">−${o.qty}</div>
    </div>`).join('');
};

// ── Export CSV
const exportCSV = () => {
  const inv = store.get('sw_inventory', []);
  const rows = [['ID','Name','Category','Quantity','Unit Price','Status']];
  inv.forEach(p => rows.push([
    p.id, `"${p.name}"`, p.category, p.qty, p.price.toFixed(2), p.qty <= 10 ? 'Low Stock' : 'In Stock'
  ]));
  const csv = rows.map(r => r.join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url;
  a.download = `steelworks_inventory_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
  toast('Inventory exported to CSV.', 'success');
};

// ── Search suggestions with history
const updateSuggestions = (query) => {
  const box = document.getElementById('suggestions');
  if (!query) { box.style.display = 'none'; return; }
  const inv = store.get('sw_inventory', []);
  const matches = [
    ...new Set([
      ...searchHistory.filter(h => h.toLowerCase().includes(query.toLowerCase())),
      ...inv.map(p => p.name).filter(n => n.toLowerCase().includes(query.toLowerCase()))
    ])
  ].slice(0, 6);
  if (matches.length === 0) { box.style.display = 'none'; return; }
  box.innerHTML = matches.map(m => `<div class="suggestion-item" onmousedown="selectSuggestion('${esc(m)}')">${esc(m)}</div>`).join('');
  box.style.display = '';
};

const selectSuggestion = (val) => {
  document.getElementById('search-input').value = val;
  document.getElementById('suggestions').style.display = 'none';
  renderInventory(val, document.getElementById('category-filter').value);
  addToSearchHistory(val);
};

const addToSearchHistory = (term) => {
  if (!term || searchHistory.includes(term)) return;
  searchHistory.unshift(term);
  if (searchHistory.length > 20) searchHistory.pop();
  store.set('sw_search_history', searchHistory);
};

// ── Theme toggle
const toggleTheme = () => {
  const html = document.documentElement;
  const isDark = html.getAttribute('data-theme') === 'dark';
  html.setAttribute('data-theme', isDark ? 'light' : 'dark');
  document.getElementById('theme-toggle').textContent = isDark ? '🌑' : '🌙';
  store.set('sw_theme', isDark ? 'light' : 'dark');
};

// ── Date formatter
const fmtDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric', hour:'2-digit', minute:'2-digit' });
};

// ── HTML escape
const esc = (s) => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

// ============================================================
// EVENT LISTENERS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Init data
  initUsers();
  initInventory();

  // Restore theme
  const savedTheme = store.get('sw_theme', 'dark');
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.getElementById('theme-toggle').textContent = savedTheme === 'dark' ? '🌙' : '🌑';

  // Restore session
  const session = store.get('sw_session');
  if (session) {
    currentUser = session;
    applyRoleUI();
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('app').style.display = 'block';
    showPage('dashboard');
  }

  // Login
  document.getElementById('login-btn').addEventListener('click', doLogin);
  document.getElementById('login-password').addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });

  // Logout
  document.getElementById('logout-btn').addEventListener('click', doLogout);

  // Nav items
  document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      if (page === 'add-product' && currentUser?.role !== 'admin') {
        toast('Admin access required.', 'error'); return;
      }
      showPage(page);
    });
  });

  // Mobile menu
  document.getElementById('menu-toggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('sidebar-overlay').classList.toggle('open');
  });
  document.getElementById('sidebar-overlay').addEventListener('click', () => {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('open');
  });

  // Theme toggle
  document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

  // Export CSV
  document.getElementById('export-csv').addEventListener('click', exportCSV);

  // Search
  document.getElementById('search-input').addEventListener('input', (e) => {
    const val = e.target.value;
    updateSuggestions(val);
    renderInventory(val, document.getElementById('category-filter').value);
  });
  document.getElementById('search-input').addEventListener('blur', () => {
    setTimeout(() => { document.getElementById('suggestions').style.display = 'none'; }, 150);
  });
  document.getElementById('search-input').addEventListener('focus', (e) => {
    if (e.target.value) updateSuggestions(e.target.value);
  });
  document.getElementById('search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      addToSearchHistory(e.target.value);
      document.getElementById('suggestions').style.display = 'none';
    }
  });

  // Category filter
  document.getElementById('category-filter').addEventListener('change', (e) => {
    renderInventory(document.getElementById('search-input').value, e.target.value);
  });

  // Add product
  document.getElementById('add-product-btn').addEventListener('click', addProduct);
  document.getElementById('add-qty').addEventListener('keydown', e => { if (e.key === 'Enter') addProduct(); });

  // Edit modal
  document.getElementById('edit-modal-close').addEventListener('click', closeEditModal);
  document.getElementById('edit-cancel').addEventListener('click', closeEditModal);
  document.getElementById('edit-save').addEventListener('click', saveEdit);
  document.getElementById('edit-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeEditModal(); });

  // Order modal
  document.getElementById('order-modal-close').addEventListener('click', closeOrderModal);
  document.getElementById('order-cancel').addEventListener('click', closeOrderModal);
  document.getElementById('order-confirm').addEventListener('click', confirmOrder);
  document.getElementById('order-modal').addEventListener('click', e => { if (e.target === e.currentTarget) closeOrderModal(); });
  document.getElementById('order-qty').addEventListener('keydown', e => { if (e.key === 'Enter') confirmOrder(); });
});
