/**
 * POWERSHIFT — FRONTEND API CLIENT & SHARED CONSTANTS (js/storage.js)
 * Connects the frontend to our Node.js + Express + MongoDB REST API.
 */

const KEYS = {
  TOKEN: 'ps_token',
  SESSION: 'ps_session'
};

const TARIFF_CONFIG = {
  ratePerKwh: 38.50,
  fixedCharge: 250,
  taxRate: 0.17
};

const ENERGY_TIPS = [
  { id: 't1', title: 'Set Inverter AC to 26°C', cat: 'cooling', icon: 'bi-snow', kwh: 65, pkr: 2500, desc: 'Each degree below 26°C increases power draw by 6–9%. 26°C balances comfort and efficiency.' },
  { id: 't2', title: 'Clean AC Air Filters Bi-Weekly', cat: 'cooling', icon: 'bi-wind', kwh: 30, pkr: 1150, desc: 'Dust-clogged filters force AC compressors to work 15% harder to cool the room.' },
  { id: 't3', title: 'Switch to 9W–12W LED Bulbs', cat: 'lighting', icon: 'bi-lightbulb', kwh: 45, pkr: 1730, desc: 'Modern LEDs use up to 80% less electricity than old halogen or incandescent bulbs.' },
  { id: 't4', title: 'Check Refrigerator Door Seals', cat: 'kitchen', icon: 'bi-door-closed', kwh: 35, pkr: 1350, desc: 'Loose rubber gaskets leak cold air, causing the fridge compressor to run twice as often.' },
  { id: 't5', title: 'Run Washers Outside Peak Hours', cat: 'appliances', icon: 'bi-water', kwh: 25, pkr: 960, desc: 'Avoid running washing machines and irons between 6 PM and 10 PM peak tariff hours.' },
  { id: 't6', title: 'Unplug Standby Electronics', cat: 'electronics', icon: 'bi-laptop', kwh: 20, pkr: 770, desc: 'TVs, PCs, and chargers left plugged in consume 5–10% idle phantom power.' }
];

const API = {
  async request(path, options = {}) {
    const token = localStorage.getItem(KEYS.TOKEN);
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (res.status === 401 && !path.startsWith('/api/auth/')) {
      localStorage.removeItem(KEYS.TOKEN);
      localStorage.removeItem(KEYS.SESSION);
      window.location.replace('auth.html');
      throw new Error(data.message || 'Session expired.');
    }

    if (!res.ok) throw new Error(data.message || 'Server request failed.');
    return data;
  }
};

const Storage = {
  calculateBill(units, customRate = TARIFF_CONFIG.ratePerKwh) {
    const u = Math.max(0, Number(units) || 0);
    const rate = Math.max(1, Number(customRate) || TARIFF_CONFIG.ratePerKwh);
    const energyCharges = u * rate;
    const fixedCharges = u > 0 ? TARIFF_CONFIG.fixedCharge : 0;
    const taxes = (energyCharges + fixedCharges) * TARIFF_CONFIG.taxRate;
    const totalAmount = energyCharges + fixedCharges + taxes;
    return {
      units: u,
      rate,
      energyCharges: Number(energyCharges.toFixed(2)),
      fixedCharges,
      taxes: Number(taxes.toFixed(2)),
      totalAmount: Number(totalAmount.toFixed(2))
    };
  },

  getSession() {
    try {
      const raw = localStorage.getItem(KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setSession(user, token = null) {
    if (token) localStorage.setItem(KEYS.TOKEN, token);
    localStorage.setItem(KEYS.SESSION, JSON.stringify(user));
    return user;
  },

  clearSession() {
    localStorage.removeItem(KEYS.TOKEN);
    localStorage.removeItem(KEYS.SESSION);
  }
};
