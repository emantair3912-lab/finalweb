/**
 * POWERSHIFT — TABBED ADMINISTRATOR CONSOLE CONTROLLER (js/admin.js)
 * Connects Admin Console to Node/Express/MongoDB backend APIs.
 */

const AdminApp = {
  chart: null,
  cachedCustomers: [],

  init() {
    const session = Auth.guardPage('admin');
    if (!session) return;
    UI.initPortalShell(session);

    this.refreshAll();
    this.bindForms();
  },

  async refreshAll() {
    try {
      const { customers, bills, payments, consumption } = await API.request('/api/admin/overview');
      this.cachedCustomers = customers;

      const collected = payments.reduce((s, p) => s + Number(p.amount), 0);
      const outstanding = bills.filter(b => b.status === 'Unpaid' || b.status === 'Overdue').reduce((s, b) => s + Number(b.totalAmount), 0);
      const totalKwh = consumption.reduce((s, c) => s + Number(c.units), 0);

      document.getElementById('admCustomers').textContent = customers.length;
      document.getElementById('admCollected').textContent = UI.formatPKR(collected);
      document.getElementById('admOutstanding').textContent = UI.formatPKR(outstanding);
      document.getElementById('admUnits').textContent = `${totalKwh.toLocaleString()} kWh`;

      const paidSum = bills.filter(b => b.status === 'Paid').reduce((s, b) => s + b.totalAmount, 0);
      const unpaidSum = bills.filter(b => b.status === 'Unpaid').reduce((s, b) => s + b.totalAmount, 0);
      const overdueSum = bills.filter(b => b.status === 'Overdue').reduce((s, b) => s + b.totalAmount, 0);

      if (this.chart) this.chart.destroy();
      this.chart = new Chart(document.getElementById('adminRevenueChart'), {
        type: 'doughnut',
        data: {
          labels: ['Collected (Paid)', 'Unpaid', 'Overdue'],
          datasets: [{ data: [paidSum, unpaidSum, overdueSum], backgroundColor: ['#20A464', '#F4C542', '#DC3545'] }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
      });

      this.renderCustomers(customers);
      this.renderBills(bills);
      this.renderPayments(payments);
      this.renderConsumption(consumption);
      this.populateSelects(customers);
    } catch (err) {
      UI.showToast(err.message, 'danger');
    }
  },

  renderCustomers(users) {
    const q = (document.getElementById('searchCust').value || '').trim().toLowerCase();
    const rows = users.filter(u => !q || u.name.toLowerCase().includes(q) || u.customerId.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
    document.getElementById('admCustBody').innerHTML = rows.length ? rows.map(u => `
      <tr>
        <td class="font-monospace fw-bold text-primary">${u.customerId}</td>
        <td class="fw-semibold">${u.name}</td>
        <td>${u.email}</td>
        <td>${u.phone || '-'}</td>
        <td><code>${u.meterNo}</code></td>
        <td class="text-end text-nowrap">
          <button class="btn btn-sm btn-outline-primary edit-cust-btn" data-id="${u._id}">Edit</button>
          <button class="btn btn-sm btn-outline-danger del-cust-btn" data-id="${u._id}" data-name="${u.name}">Delete</button>
        </td>
      </tr>`).join('') : '<tr><td colspan="6" class="text-center text-muted py-3">No customers found.</td></tr>';

    document.querySelectorAll('.edit-cust-btn').forEach(b => b.addEventListener('click', () => {
      const u = this.cachedCustomers.find(x => x._id === b.dataset.id);
      if (!u) return;
      document.getElementById('editCustId').value = u._id;
      document.getElementById('editCustName').value = u.name;
      document.getElementById('editCustPhone').value = u.phone || '';
      document.getElementById('editCustAddress').value = u.address || '';
      new bootstrap.Modal(document.getElementById('editCustomerModal')).show();
    }));

    document.querySelectorAll('.del-cust-btn').forEach(b => b.addEventListener('click', async () => {
      if (!confirm(`Delete customer "${b.dataset.name}" from MongoDB?`)) return;
      try {
        await API.request(`/api/admin/customers/${b.dataset.id}`, { method: 'DELETE' });
        UI.showToast('Customer deleted.', 'info');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    }));
  },

  renderBills(bills) {
    const badgeMap = { Paid: 'status-paid', Unpaid: 'status-unpaid', Overdue: 'status-overdue', Pending: 'status-pending' };
    document.getElementById('admBillsBody').innerHTML = bills.map(b => `
      <tr>
        <td class="font-monospace fw-bold text-primary">${b.billId}</td>
        <td>${b.customerName} <small class="text-muted">(${b.customerId})</small></td>
        <td>${b.month}</td>
        <td>${b.units} kWh</td>
        <td class="fw-bold">${UI.formatPKR(b.totalAmount)}</td>
        <td><span class="status-badge ${badgeMap[b.status] || 'status-unpaid'}">${b.status}</span></td>
        <td class="text-end text-nowrap">
          ${b.status !== 'Paid' ? `<button class="btn btn-sm btn-outline-success mark-paid-btn" data-id="${b.billId}">Mark Paid</button>` : ''}
          <button class="btn btn-sm btn-outline-danger del-bill-btn" data-id="${b.billId}">Delete</button>
        </td>
      </tr>`).join('');

    document.querySelectorAll('.mark-paid-btn').forEach(btn => btn.addEventListener('click', async () => {
      try {
        await API.request(`/api/admin/bills/${btn.dataset.id}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Paid' }) });
        UI.showToast('Bill marked Paid.');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    }));

    document.querySelectorAll('.del-bill-btn').forEach(btn => btn.addEventListener('click', async () => {
      if (!confirm(`Delete bill ${btn.dataset.id}?`)) return;
      try {
        await API.request(`/api/admin/bills/${btn.dataset.id}`, { method: 'DELETE' });
        UI.showToast('Bill removed.', 'info');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    }));
  },

  renderPayments(payments) {
    document.getElementById('admPaymentsBody').innerHTML = payments.length ? payments.map(p => `
      <tr>
        <td class="font-monospace fw-bold text-primary">${p.txnId}</td>
        <td>${p.customerName}</td>
        <td><code>${p.billId}</code></td>
        <td class="fw-bold text-success">${UI.formatPKR(p.amount)}</td>
        <td>${p.method}</td>
        <td><span class="status-badge ${p.status === 'Completed' ? 'status-paid' : 'status-pending'}">${p.status}</span></td>
      </tr>`).join('') : '<tr><td colspan="6" class="text-center text-muted py-3">No payment records.</td></tr>';
  },

  renderConsumption(records) {
    document.getElementById('admUsageBody').innerHTML = records.map(r => `
      <tr>
        <td class="font-monospace fw-bold text-primary">${r.recordId}</td>
        <td><code>${r.customerId}</code></td>
        <td>${r.month}</td>
        <td><strong>${r.units}</strong> kWh</td>
        <td>${UI.formatPKR(r.estimatedBill)}</td>
        <td>${r.date}</td>
      </tr>`).join('');
  },

  populateSelects(users) {
    const opts = users.map(u => `<option value="${u.customerId}">${u.name} (${u.customerId})</option>`).join('');
    document.getElementById('billCustSelect').innerHTML = opts;
    document.getElementById('usageCustSelect').innerHTML = opts;
  },

  bindForms() {
    document.getElementById('searchCust').addEventListener('input', () => this.renderCustomers(this.cachedCustomers));

    document.getElementById('addCustomerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await API.request('/api/admin/customers', {
          method: 'POST',
          body: JSON.stringify({
            name: document.getElementById('newCustName').value.trim(),
            email: document.getElementById('newCustEmail').value.trim(),
            phone: document.getElementById('newCustPhone').value.trim()
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('addCustomerModal')).hide();
        e.target.reset();
        UI.showToast('Customer added to MongoDB!');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    document.getElementById('editCustomerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const id = document.getElementById('editCustId').value;
        await API.request(`/api/admin/customers/${id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('editCustName').value.trim(),
            phone: document.getElementById('editCustPhone').value.trim(),
            address: document.getElementById('editCustAddress').value.trim()
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('editCustomerModal')).hide();
        UI.showToast('Customer updated!');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    document.getElementById('billUnitsInput').addEventListener('input', (e) => {
      document.getElementById('admBillPreview').textContent = UI.formatPKR(Storage.calculateBill(e.target.value).totalAmount);
    });

    document.getElementById('createBillForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await API.request('/api/admin/bills', {
          method: 'POST',
          body: JSON.stringify({
            customerId: document.getElementById('billCustSelect').value,
            month: document.getElementById('billMonthInput').value.trim(),
            units: Number(document.getElementById('billUnitsInput').value),
            dueDate: document.getElementById('billDueInput').value
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('createBillModal')).hide();
        e.target.reset();
        UI.showToast('Bill generated in MongoDB!');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    document.getElementById('adminReadingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await API.request('/api/admin/consumption', {
          method: 'POST',
          body: JSON.stringify({
            customerId: document.getElementById('usageCustSelect').value,
            month: document.getElementById('usageMonthInput').value.trim(),
            units: Number(document.getElementById('usageUnitsInput').value),
            date: document.getElementById('usageDateInput').value
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('adminReadingModal')).hide();
        e.target.reset();
        UI.showToast('Meter reading saved!');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    document.getElementById('resetDataBtn').addEventListener('click', async () => {
      if (!confirm('Reset MongoDB collections back to factory demo defaults?')) return;
      try {
        await API.request('/api/admin/reset', { method: 'POST' });
        UI.showToast('MongoDB demo data reset!');
        this.refreshAll();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });
  }
};
