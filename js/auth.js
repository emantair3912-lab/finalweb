/**
 * POWERSHIFT — FRONTEND AUTHENTICATION, GUARDS & SHARED UI HELPERS (js/auth.js)
 */

const Auth = {
  async login(email, password) {
    try {
      const data = await API.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
      Storage.setSession(data.user, data.token);
      return { ok: true, msg: data.message, redirect: data.redirect };
    } catch (err) {
      return { ok: false, msg: err.message };
    }
  },

  async register(formData) {
    try {
      const data = await API.request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      Storage.setSession(data.user, data.token);
      return { ok: true, msg: data.message, redirect: data.redirect };
    } catch (err) {
      return { ok: false, msg: err.message };
    }
  },

  logout() {
    Storage.clearSession();
    window.location.href = 'auth.html';
  },

  guardPage(requiredRole = null) {
    const token = localStorage.getItem(KEYS.TOKEN);
    const session = Storage.getSession();
    if (!token || !session) {
      window.location.replace('auth.html');
      return null;
    }
    if (requiredRole === 'admin' && session.role !== 'admin') {
      alert('Admin privileges required. Redirecting to Customer Dashboard.');
      window.location.replace('dashboard.html');
      return null;
    }
    return session;
  }
};

const UI = {
  formatPKR(amount) {
    return '₨ ' + (Number(amount) || 0).toLocaleString('en-PK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  showToast(message, type = 'success') {
    let box = document.getElementById('toastBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'toastBox';
      document.body.appendChild(box);
    }
    const colors = { success: 'bg-success', danger: 'bg-danger', warning: 'bg-warning text-dark', info: 'bg-primary' };
    const el = document.createElement('div');
    el.className = `toast show align-items-center text-white border-0 shadow ${colors[type] || 'bg-dark'}`;
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body fw-semibold"></div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto"></button>
      </div>`;
    el.querySelector('.toast-body').textContent = message;
    el.querySelector('button').addEventListener('click', () => el.remove());
    box.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  },

  syncPublicNavbar() {
    const container = document.getElementById('navAuthActions');
    if (!container) return;
    const session = Storage.getSession();
    if (session && localStorage.getItem(KEYS.TOKEN)) {
      const target = session.role === 'admin' ? 'admin.html' : 'dashboard.html';
      container.innerHTML = `
        <a href="${target}" class="btn btn-navy btn-sm"><i class="bi bi-speedometer2"></i> ${session.name.split(' ')[0]}'s Portal</a>
        <button class="btn btn-outline-danger btn-sm" id="navSignOutBtn"><i class="bi bi-box-arrow-right"></i></button>`;
      document.getElementById('navSignOutBtn').addEventListener('click', () => Auth.logout());
    } else {
      container.innerHTML = `
        <a href="auth.html" class="btn btn-outline-dark btn-sm">Sign In</a>
        <a href="auth.html?tab=signup" class="btn btn-energy btn-sm">Get Started</a>`;
    }
  },

  initPortalShell(session) {
    if (!session) return;
    const nameEl = document.getElementById('userNameDisplay');
    const idEl = document.getElementById('userIdDisplay');
    const avatarEl = document.getElementById('userAvatarDisplay');
    if (nameEl) nameEl.textContent = session.name;
    if (idEl) idEl.textContent = `${session.customerId} • ${session.meterNo}`;
    if (avatarEl) avatarEl.textContent = session.name.charAt(0).toUpperCase();

    document.querySelectorAll('.logout-trigger').forEach(btn => {
      btn.addEventListener('click', (e) => { e.preventDefault(); Auth.logout(); });
    });

    const toggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('appSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (toggle && sidebar && backdrop) {
      const flip = () => { sidebar.classList.toggle('show'); backdrop.classList.toggle('show'); };
      toggle.addEventListener('click', flip);
      backdrop.addEventListener('click', flip);
    }
  }
};
