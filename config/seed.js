/**
 * MongoDB Database Seeder (config/seed.js)
 * Seeds initial demo data if collections are empty, or resets on admin request.
 */
const User = require('../models/User');
const Consumption = require('../models/Consumption');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const { hashPassword } = require('../middleware/authMiddleware');
const { calculateBill } = require('../utils/tariff');

async function seedDatabase(forceReset = false) {
  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Consumption.deleteMany({}),
      Bill.deleteMany({}),
      Payment.deleteMany({})
    ]);
  }

  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  await User.insertMany([
    { customerId: 'ADMIN-001', name: 'Engr. Bilal Siddiqui', email: 'admin@powershift.demo', passwordHash: hashPassword('Admin123!'), phone: '+92 300 1234567', address: 'PowerShift Grid HQ, G-8, Islamabad', role: 'admin', meterNo: 'MTR-ADMIN' },
    { customerId: 'CUST-1001', name: 'Mohammad Usman', email: 'user@powershift.demo', passwordHash: hashPassword('User123!'), phone: '+92 321 9876543', address: 'House 14, Street 5, F-7/2, Islamabad', role: 'user', meterNo: 'MTR-90241' },
    { customerId: 'CUST-1002', name: 'Ahmed Raza Khan', email: 'ahmed@powershift.demo', passwordHash: hashPassword('User123!'), phone: '+92 333 4567890', address: 'Flat 4B, Gulberg Heights, Lahore', role: 'user', meterNo: 'MTR-81204' },
    { customerId: 'CUST-1003', name: 'Fatima Noor', email: 'fatima@powershift.demo', passwordHash: hashPassword('User123!'), phone: '+92 312 8765432', address: 'House 82, Phase 6, DHA, Karachi', role: 'user', meterNo: 'MTR-75199' }
  ]);

  const readings = [
    { recordId: 'REC-10', customerId: 'CUST-1001', month: 'October 2026', units: 385, meterNo: 'MTR-90241', date: '2026-10-01' },
    { recordId: 'REC-09', customerId: 'CUST-1001', month: 'September 2026', units: 420, meterNo: 'MTR-90241', date: '2026-09-01' },
    { recordId: 'REC-08', customerId: 'CUST-1001', month: 'August 2026', units: 480, meterNo: 'MTR-90241', date: '2026-08-01' },
    { recordId: 'REC-07', customerId: 'CUST-1001', month: 'July 2026', units: 510, meterNo: 'MTR-90241', date: '2026-07-01' },
    { recordId: 'REC-06', customerId: 'CUST-1001', month: 'June 2026', units: 460, meterNo: 'MTR-90241', date: '2026-06-01' },
    { recordId: 'REC-05', customerId: 'CUST-1001', month: 'May 2026', units: 340, meterNo: 'MTR-90241', date: '2026-05-01' },
    { recordId: 'REC-10A', customerId: 'CUST-1002', month: 'October 2026', units: 440, meterNo: 'MTR-81204', date: '2026-10-01' },
    { recordId: 'REC-09F', customerId: 'CUST-1003', month: 'September 2026', units: 310, meterNo: 'MTR-75199', date: '2026-09-01' }
  ].map(r => ({ ...r, estimatedBill: calculateBill(r.units).totalAmount }));

  await Consumption.insertMany(readings);

  const makeBill = (billId, customerId, customerName, month, units, dueDate, status, paidDate = null, paymentMethod = null, transactionId = null) => ({
    billId, customerId, customerName, month, dueDate, status, paidDate, paymentMethod, transactionId, ...calculateBill(units)
  });

  await Bill.insertMany([
    makeBill('BILL-2026-10', 'CUST-1001', 'Mohammad Usman', 'October 2026', 385, '2026-11-12', 'Unpaid'),
    makeBill('BILL-2026-09', 'CUST-1001', 'Mohammad Usman', 'September 2026', 420, '2026-10-12', 'Paid', '2026-10-08', 'Credit / Debit Card', 'TXN-984210'),
    makeBill('BILL-2026-08', 'CUST-1001', 'Mohammad Usman', 'August 2026', 480, '2026-09-12', 'Paid', '2026-09-09', 'EasyPaisa Wallet', 'TXN-873192'),
    makeBill('BILL-2026-07', 'CUST-1001', 'Mohammad Usman', 'July 2026', 510, '2026-08-12', 'Paid', '2026-08-10', '1LINK Bank Transfer', 'TXN-762145'),
    makeBill('BILL-2026-10A', 'CUST-1002', 'Ahmed Raza Khan', 'October 2026', 440, '2026-11-12', 'Unpaid'),
    makeBill('BILL-2026-09F', 'CUST-1003', 'Fatima Noor', 'September 2026', 310, '2026-09-25', 'Overdue')
  ]);

  await Payment.insertMany([
    { txnId: 'TXN-984210', billId: 'BILL-2026-09', customerId: 'CUST-1001', customerName: 'Mohammad Usman', amount: calculateBill(420).totalAmount, method: 'Credit / Debit Card', reference: 'VISA-9428', status: 'Completed', paidAt: new Date('2026-10-08T14:30:00Z') },
    { txnId: 'TXN-873192', billId: 'BILL-2026-08', customerId: 'CUST-1001', customerName: 'Mohammad Usman', amount: calculateBill(480).totalAmount, method: 'EasyPaisa Wallet', reference: 'EP-78192', status: 'Completed', paidAt: new Date('2026-09-09T11:15:00Z') },
    { txnId: 'TXN-762145', billId: 'BILL-2026-07', customerId: 'CUST-1001', customerName: 'Mohammad Usman', amount: calculateBill(510).totalAmount, method: '1LINK Bank Transfer', reference: 'HBL-00912', status: 'Completed', paidAt: new Date('2026-08-10T16:45:00Z') }
  ]);

  console.log('✅ MongoDB seeded with initial PowerShift demo data.');
}

module.exports = { seedDatabase };

