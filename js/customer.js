/**
 * POWERSHIFT — CUSTOMER PORTAL CONTROLLER (js/customer.js)
 * Connects Landing Estimator, Dashboard + Consumption, Bills + Payments,
 * and Energy Tips + Profile to our Node/Express/MongoDB backend.
 */

const CustomerApp = {
  // 1. PUBLIC LANDING PAGE ESTIMATOR (index.html)
  initEstimator() {
    UI.syncPublicNavbar();
    const kwhInput = document.getElementById('estKwh');
    const rateInput = document.getElementById('estRate');
    if (!kwhInput) return;

    const update = () => {
      const units = Number(kwhInput.value) || 0;
      const calc = Storage.calculateBill(units, rateInput.value);

      document.getElementById('estTotal').textContent = UI.formatPKR(calc.totalAmount);
      document.getElementById('estEnergy').textContent = UI.formatPKR(calc.energyCharges);
      document.getElementById('estFixed').textContent = UI.formatPKR(calc.fixedCharges);
      document.getElementById('estTax').textContent = UI.formatPKR(calc.taxes);

      const badge = document.getElementById('estSlab');
      if (units <= 100) { badge.textContent = 'Protected Tier (≤ 100 kWh)'; badge.className = 'badge bg-success'; }
      else if (units <= 300) { badge.textContent = 'Standard Residential (101–300 kWh)'; badge.className = 'badge bg-primary'; }
      else if (units <= 700) { badge.textContent = 'High Consumption (301–700 kWh)'; badge.className = 'badge bg-warning text-dark'; }
      else { badge.textContent = 'Heavy Surcharge (> 700 kWh)'; badge.className = 'badge bg-danger'; }
    };

    kwhInput.addEventListener('input', update);
    rateInput.addEventListener('input', update);
    update();
  },

  // 2. CUSTOMER DASHBOARD + CONSUMPTION TRACKER (dashboard.html)
  initDashboard() {
    const session = Auth.guardPage();
    if (!session) return;
    UI.initPortalShell(session);

    let barChart = null;
    let lineChart = null;
    let cachedRecords = [];

    const refresh = async () => {
      try {
        const { consumption, bills, payments } = await API.request('/api/customer/dashboard');
        cachedRecords = consumption;

        const cur = consumption[0], prev = consumption[1];
        document.getElementById('kpiUnits').textContent = cur ? `${cur.units} kWh` : '0 kWh';
        if (cur && prev) {
          const pct = (((cur.units - prev.units) / prev.units) * 100).toFixed(1);
          const deltaEl = document.getElementById('kpiDelta');
          deltaEl.textContent = `${pct <= 0 ? '↓' : '↑'} ${Math.abs(pct)}% vs last month`;
          deltaEl.className = `small fw-semibold ${pct <= 0 ? 'text-success' : 'text-danger'}`;
        }

        const latestBill = bills[0];
        document.getElementById('kpiBill').textContent = latestBill ? UI.formatPKR(latestBill.totalAmount) : '₨ 0.00';

        const unpaid = bills.filter(b => b.status === 'Unpaid' || b.status === 'Overdue');
        const unpaidTotal = unpaid.reduce((sum, b) => sum + b.totalAmount, 0);
        document.getElementById('kpiOutstanding').textContent = UI.formatPKR(unpaidTotal);
        document.getElementById('kpiUnpaidCount').textContent = unpaid.length ? `${unpaid.length} bill(s) pending` : 'All settled';

        const lastPay = payments[0];
        document.getElementById('kpiLastPay').textContent = lastPay ? UI.formatPKR(lastPay.amount) : '₨ 0.00';
        document.getElementById('kpiLastPayMethod').textContent = lastPay ? lastPay.method : 'No payments yet';

        const banner = document.getElementById('unpaidBanner');
        banner.innerHTML = unpaid.length > 0 ? `
          <div class="alert alert-warning d-flex flex-wrap justify-content-between align-items-center mb-4">
            <div><i class="bi bi-exclamation-triangle-fill me-2"></i><strong>Bill Due:</strong> ${unpaid[0].month} (${UI.formatPKR(unpaid[0].totalAmount)}) due by ${unpaid[0].dueDate}.</div>
            <a href="bills.html?pay=${unpaid[0].billId}" class="btn btn-navy btn-sm mt-2 mt-sm-0">Pay Now</a>
          </div>` : '';

        const chrono = [...consumption].reverse();
        const labels = chrono.map(r => r.month.split(' ')[0]);
        const unitsData = chrono.map(r => r.units);
        const costData = chrono.map(r => r.estimatedBill);

        if (barChart) barChart.destroy();
        barChart = new Chart(document.getElementById('usageBarChart'), {
          type: 'bar',
          data: {
            labels,
            datasets: [{ label: 'Units (kWh)', data: unitsData, backgroundColor: unitsData.map((_, i) => i === unitsData.length - 1 ? '#20A464' : '#12304A'), borderRadius: 6 }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });

        if (lineChart) lineChart.destroy();
        lineChart = new Chart(document.getElementById('billLineChart'), {
          type: 'line',
          data: {
            labels,
            datasets: [{ label: 'Estimated Bill (PKR)', data: costData, borderColor: '#20A464', backgroundColor: 'rgba(32,164,100,0.12)', fill: true, tension: 0.35 }]
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        });

        renderTable();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    };

    const searchInput = document.getElementById('searchUsage');
    const sortSelect = document.getElementById('sortUsage');

    const getFiltered = () => {
      const q = searchInput.value.trim().toLowerCase();
      let list = cachedRecords.filter(r => !q || r.month.toLowerCase().includes(q) || r.recordId.toLowerCase().includes(q));
      if (sortSelect.value === 'units-desc') list.sort((a, b) => b.units - a.units);
      else if (sortSelect.value === 'units-asc') list.sort((a, b) => a.units - b.units);
      else list.sort((a, b) => new Date(b.date) - new Date(a.date));
      return list;
    };

    const renderTable = () => {
      const rows = getFiltered();
      const tbody = document.getElementById('usageTableBody');
      tbody.innerHTML = rows.length ? rows.map(r => `
        <tr>
          <td class="font-monospace fw-bold text-primary">${r.recordId}</td>
          <td class="fw-semibold">${r.month}</td>
          <td>${r.date}</td>
          <td><strong>${r.units}</strong> kWh</td>
          <td><strong>${UI.formatPKR(r.estimatedBill)}</strong></td>
        </tr>`).join('') : '<tr><td colspan="5" class="text-center text-muted py-4">No consumption records found.</td></tr>';
    };

    searchInput.addEventListener('input', renderTable);
    sortSelect.addEventListener('change', renderTable);

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
      const rows = getFiltered();
      if (!rows.length) return UI.showToast('No records to export.', 'warning');
      const csv = ['Record ID,Month,Date,Units (kWh),Estimated Bill (PKR)', ...rows.map(r => `${r.recordId},"${r.month}",${r.date},${r.units},${r.estimatedBill}`)].join('\n');
      const a = document.createElement('a');
      a.href = encodeURI('data:text/csv;charset=utf-8,' + csv);
      a.download = `powershift-${session.customerId}.csv`;
      a.click();
      UI.showToast('CSV report downloaded!');
    });

    const unitInput = document.getElementById('newUnitsInput');
    unitInput.addEventListener('input', () => {
      document.getElementById('newReadingPreview').textContent = UI.formatPKR(Storage.calculateBill(unitInput.value).totalAmount);
    });

    document.getElementById('addReadingForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await API.request('/api/customer/consumption', {
          method: 'POST',
          body: JSON.stringify({
            month: document.getElementById('newMonthInput').value.trim(),
            units: Number(unitInput.value),
            date: document.getElementById('newDateInput').value
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('addReadingModal')).hide();
        e.target.reset();
        UI.showToast('Meter reading saved to MongoDB & bill issued!');
        refresh();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    refresh();
  },

  // 3. BILLS, SIMULATED PAYMENT & PRINTABLE RECEIPT (bills.html)
  initBillsPage() {
    const session = Auth.guardPage();
    if (!session) return;
    UI.initPortalShell(session);

    let cachedBills = [];
    let cachedPayments = [];
    let activeBillForPay = null;
    let selectedMethod = 'Credit / Debit Card';

    const refresh = async () => {
      try {
        const data = await API.request('/api/customer/dashboard');
        cachedBills = data.bills;
        cachedPayments = data.payments;

        const paid = cachedBills.filter(b => b.status === 'Paid').length;
        const unpaidBills = cachedBills.filter(b => b.status === 'Unpaid' || b.status === 'Overdue');
        const dueSum = unpaidBills.reduce((s, b) => s + b.totalAmount, 0);

        document.getElementById('statTotal').textContent = cachedBills.length;
        document.getElementById('statPaid').textContent = paid;
        document.getElementById('statUnpaid').textContent = unpaidBills.length;
        document.getElementById('statDueAmount').textContent = UI.formatPKR(dueSum);

        renderBills();
        renderPayments();
        return true;
      } catch (err) {
        UI.showToast(err.message, 'danger');
        return false;
      }
    };

    const statusFilter = document.getElementById('filterBillStatus');
    const searchBill = document.getElementById('searchBill');

    const renderBills = () => {
      const q = searchBill.value.trim().toLowerCase();
      const st = statusFilter.value;
      const rows = cachedBills.filter(b =>
        (st === 'ALL' || b.status === st) &&
        (!q || b.billId.toLowerCase().includes(q) || b.month.toLowerCase().includes(q))
      );

      const tbody = document.getElementById('billsTableBody');
      if (!rows.length) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No matching bills found.</td></tr>';
        return;
      }

      const badgeMap = { Paid: 'status-paid', Unpaid: 'status-unpaid', Overdue: 'status-overdue', Pending: 'status-pending' };
      tbody.innerHTML = rows.map(b => {
        const canPay = b.status === 'Unpaid' || b.status === 'Overdue';
        return `
          <tr>
            <td class="font-monospace fw-bold text-primary">${b.billId}</td>
            <td class="fw-semibold">${b.month}</td>
            <td>${b.units} kWh</td>
            <td class="fw-bold">${UI.formatPKR(b.totalAmount)}</td>
            <td>${b.dueDate}</td>
            <td><span class="status-badge ${badgeMap[b.status] || 'status-unpaid'}">${b.status}</span></td>
            <td class="text-end text-nowrap">
              ${canPay ? `<button class="btn btn-energy btn-sm me-1 pay-btn" data-id="${b.billId}">Pay Now</button>` : ''}
              <button class="btn btn-outline-secondary btn-sm view-btn" data-id="${b.billId}">Details</button>
            </td>
          </tr>`;
      }).join('');

      tbody.querySelectorAll('.view-btn').forEach(btn => btn.addEventListener('click', () => openInvoice(btn.dataset.id)));
      tbody.querySelectorAll('.pay-btn').forEach(btn => btn.addEventListener('click', () => openCheckout(btn.dataset.id)));
    };

    const renderPayments = () => {
      const tbody = document.getElementById('paymentsTableBody');
      if (!cachedPayments.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">No payments recorded yet.</td></tr>';
        return;
      }
      tbody.innerHTML = cachedPayments.map(p => `
        <tr>
          <td class="font-monospace fw-bold">${p.txnId}</td>
          <td><code>${p.billId}</code></td>
          <td>${p.method}</td>
          <td class="fw-bold text-success">${UI.formatPKR(p.amount)}</td>
          <td>${new Date(p.paidAt).toLocaleDateString('en-GB')}</td>
          <td class="text-end"><button class="btn btn-outline-primary btn-sm receipt-btn" data-txn="${p.txnId}"><i class="bi bi-receipt"></i> Receipt</button></td>
        </tr>`).join('');

      tbody.querySelectorAll('.receipt-btn').forEach(btn => btn.addEventListener('click', () => openReceipt(btn.dataset.txn)));
    };

    const openInvoice = (billId) => {
      const b = cachedBills.find(x => x.billId === billId);
      if (!b) return;
      document.getElementById('invoiceModalBody').innerHTML = `
        <div class="d-flex justify-content-between border-bottom pb-2 mb-3">
          <div><strong>${b.customerName}</strong><div class="small text-muted">${b.customerId} • ${b.month}</div></div>
          <div class="text-end"><strong class="font-monospace text-primary">${b.billId}</strong><div class="small text-muted">Due: ${b.dueDate}</div></div>
        </div>
        <table class="table table-sm border mb-3">
          <tr><td>Energy Charges (${b.units} kWh × ₨ ${b.rate})</td><td class="text-end">${UI.formatPKR(b.energyCharges)}</td></tr>
          <tr><td>Fixed Grid Access Fee</td><td class="text-end">${UI.formatPKR(b.fixedCharges)}</td></tr>
          <tr><td>Govt. Duty &amp; GST (17%)</td><td class="text-end">${UI.formatPKR(b.taxes)}</td></tr>
          <tr class="table-light fw-bold"><td>Total Payable</td><td class="text-end text-primary">${UI.formatPKR(b.totalAmount)}</td></tr>
        </table>
        <div class="small text-muted">${b.status === 'Paid' ? `Settled on ${b.paidDate} via ${b.paymentMethod} (${b.transactionId})` : `Status: ${b.status}`}</div>`;
      new bootstrap.Modal(document.getElementById('invoiceModal')).show();
    };

    const openCheckout = (billId) => {
      const b = cachedBills.find(x => x.billId === billId);
      if (!b) return;
      if (b.status === 'Paid' || b.status === 'Pending') {
        return UI.showToast('This bill is already paid or awaiting cash confirmation.', 'warning');
      }
      activeBillForPay = b;
      document.getElementById('payBillSummary').innerHTML = `
        <div class="d-flex justify-content-between"><span>Invoice: <strong>${b.billId}</strong> (${b.month})</span><strong class="text-success fs-5">${UI.formatPKR(b.totalAmount)}</strong></div>`;
      new bootstrap.Modal(document.getElementById('paymentModal')).show();
    };

    document.querySelectorAll('.pay-method-card').forEach(card => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.pay-method-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        selectedMethod = card.dataset.method;
        const isCash = selectedMethod.toLowerCase().includes('cash');
        document.getElementById('payRefLabel').textContent = isCash ? 'Collection Branch / Counter' : 'Test Account / Card Reference';
        document.getElementById('payRefInput').value = isCash ? 'G-8 Markaz Counter' : '4242-XXXX-4242';
      });
    });

    document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activeBillForPay) return;
      if (!document.getElementById('payConfirmCheck').checked) return UI.showToast('Confirm simulated payment checkbox.', 'warning');

      try {
        const { payment } = await API.request('/api/customer/payments', {
          method: 'POST',
          body: JSON.stringify({
            billId: activeBillForPay.billId,
            method: selectedMethod,
            reference: document.getElementById('payRefInput').value.trim()
          })
        });
        bootstrap.Modal.getInstance(document.getElementById('paymentModal')).hide();
        UI.showToast('Payment saved to MongoDB!');
        await refresh();
        openReceipt(payment.txnId);
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    const openReceipt = (txnId) => {
      const txn = cachedPayments.find(p => p.txnId === txnId);
      if (!txn) return;
      document.getElementById('receiptBody').innerHTML = `
        <div class="text-center border-bottom pb-3 mb-3">
          <span class="badge ${txn.status === 'Completed' ? 'bg-success' : 'bg-warning text-dark'} mb-2">${txn.status}</span>
          <h5 class="fw-bold mb-0">PowerShift Official Receipt</h5>
          <div class="small text-muted font-monospace">${txn.txnId}</div>
        </div>
        <div class="small mb-3">
          <div class="d-flex justify-content-between py-1"><span>Customer:</span><strong>${txn.customerName} (${txn.customerId})</strong></div>
          <div class="d-flex justify-content-between py-1"><span>Bill ID:</span><strong>${txn.billId}</strong></div>
          <div class="d-flex justify-content-between py-1"><span>Channel:</span><strong>${txn.method}</strong></div>
          <div class="d-flex justify-content-between py-1"><span>Reference:</span><code>${txn.reference}</code></div>
          <div class="d-flex justify-content-between py-1"><span>Date:</span><span>${new Date(txn.paidAt).toLocaleString()}</span></div>
          <div class="d-flex justify-content-between py-2 border-top mt-2 fs-6"><strong>Total Amount:</strong><strong class="text-success">${UI.formatPKR(txn.amount)}</strong></div>
        </div>`;

      document.getElementById('downloadReceiptBtn').onclick = () => {
        const text = `POWERSHIFT RECEIPT\nTxn: ${txn.txnId}\nBill: ${txn.billId}\nCustomer: ${txn.customerName}\nMethod: ${txn.method}\nAmount: ${UI.formatPKR(txn.amount)}\nStatus: ${txn.status}\nDate: ${txn.paidAt}`;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
        link.download = `Receipt-${txn.txnId}.txt`;
        link.click();
      };
      new bootstrap.Modal(document.getElementById('receiptModal')).show();
    };

    searchBill.addEventListener('input', renderBills);
    statusFilter.addEventListener('change', renderBills);
    refresh().then(() => {
      const payId = new URLSearchParams(window.location.search).get('pay');
      if (payId) openCheckout(payId);
    });
  },

  // 4. ENERGY TIPS & PROFILE PAGE (profile.html)
  initProfilePage() {
    const session = Auth.guardPage();
    if (!session) return;
    UI.initPortalShell(session);

    let currentUser = session;
    let currentCat = 'ALL';

    const loadMe = async () => {
      try {
        const { user } = await API.request('/api/auth/me');
        currentUser = user;
        Storage.setSession(user);
        UI.initPortalShell(user);
        document.getElementById('profName').value = user.name;
        document.getElementById('profEmail').value = user.email;
        document.getElementById('profPhone').value = user.phone || '';
        document.getElementById('profAddress').value = user.address || '';
        document.getElementById('profMeter').value = user.meterNo || '';
        renderTips();
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    };

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { user } = await API.request('/api/customer/profile', {
          method: 'PUT',
          body: JSON.stringify({
            name: document.getElementById('profName').value.trim(),
            phone: document.getElementById('profPhone').value.trim(),
            address: document.getElementById('profAddress').value.trim()
          })
        });
        currentUser = user;
        Storage.setSession(user);
        UI.initPortalShell(user);
        UI.showToast('Profile saved to MongoDB!');
      } catch (err) {
        UI.showToast(err.message, 'danger');
      }
    });

    const renderTips = () => {
      const userBm = currentUser.bookmarks || [];
      const list = ENERGY_TIPS.filter(t => currentCat === 'ALL' || (currentCat === 'BOOKMARKED' ? userBm.includes(t.id) : t.cat === currentCat));

      document.getElementById('tipsGrid').innerHTML = list.length ? list.map(t => {
        const saved = userBm.includes(t.id);
        return `
          <div class="col-md-6 col-lg-4">
            <div class="ps-card h-100 d-flex flex-column justify-content-between">
              <div>
                <div class="d-flex justify-content-between mb-2">
                  <span class="badge bg-light text-dark border"><i class="bi ${t.icon}"></i> ${t.cat}</span>
                  <button class="btn btn-sm btn-link p-0 bm-btn" data-id="${t.id}" title="Bookmark">
                    <i class="bi ${saved ? 'bi-bookmark-star-fill text-warning' : 'bi-bookmark text-muted'} fs-5"></i>
                  </button>
                </div>
                <h6 class="fw-bold">${t.title}</h6>
                <p class="small text-muted mb-3">${t.desc}</p>
              </div>
              <div class="border-top pt-2 small d-flex justify-content-between">
                <span class="text-muted">Est. Savings:</span>
                <strong class="text-success">~₨ ${t.pkr}/mo (${t.kwh} kWh)</strong>
              </div>
            </div>
          </div>`;
      }).join('') : '<div class="col-12 text-center text-muted py-4">No tips in this filter yet.</div>';

      document.querySelectorAll('.bm-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            const { bookmarks } = await API.request(`/api/customer/bookmarks/${btn.dataset.id}`, { method: 'POST' });
            currentUser.bookmarks = bookmarks;
            Storage.setSession(currentUser);
            renderTips();
          } catch (err) {
            UI.showToast(err.message, 'danger');
          }
        });
      });
    };

    document.querySelectorAll('.tip-filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tip-filter-btn').forEach(b => b.classList.replace('btn-navy', 'btn-outline-secondary'));
        btn.classList.replace('btn-outline-secondary', 'btn-navy');
        currentCat = btn.dataset.cat;
        renderTips();
      });
    });

    loadMe();
  }
};
