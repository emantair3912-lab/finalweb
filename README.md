# DEPLOYED LINK:https://sparkly-cheesecake-d91583.netlify.app/
# PowerShift — Electricity Consumption Management System ⚡
**Full-Stack Web Lab Project (HTML5, Bootstrap 5, Chart.js, Node.js, Express.js, MongoDB & Mongoose)**

---

## 1. Architecture Overview
PowerShift uses a clean **Client-Server REST API** architecture:
- **Frontend**: HTML5, CSS3, Bootstrap 5, Vanilla JS (`fetch()`), and Chart.js served directly by Express.
- **Backend**: Node.js + Express.js REST API (`express` & `mongoose` only — security handled via Node's built-in `crypto` module).
- **Database**: MongoDB accessed via Mongoose ODM (`User`, `Consumption`, `Bill`, `Payment` schemas).

---

## 2. Project Structure
```
power-shift-consumption/
├── server.js                    # Express server, static hosting & MongoDB connection
├── package.json                 # Dependencies: express, mongoose ONLY
├── .env / .env.example          # PORT, MONGODB_URI, JWT_SECRET
├── config/seed.js               # Auto-seeds demo data if MongoDB is empty
├── utils/tariff.js              # Server-side PKR bill calculation formula
├── middleware/authMiddleware.js # Node crypto scrypt hashing, HMAC tokens & role guards
├── models/
│   ├── User.js                  # Customer & Admin schema
│   ├── Consumption.js           # Monthly kWh readings schema
│   ├── Bill.js                  # Itemized electricity invoice schema
│   └── Payment.js               # Payment transaction ledger schema
├── routes/
│   ├── authRoutes.js            # /api/auth/* (register, login, me)
│   ├── customerRoutes.js        # /api/customer/* (dashboard, readings, pay, profile, bookmarks)
│   └── adminRoutes.js           # /api/admin/* (overview, customer CRUD, bills, reset)
├── index.html, auth.html, dashboard.html, bills.html, profile.html, admin.html
├── css/style.css
└── js/ (storage.js, auth.js, customer.js, admin.js)
```

---

## 3. REST API Endpoints
| Method & Endpoint | Protection | Purpose |
| :--- | :--- | :--- |
| `POST /api/auth/register` | Public | Registers new user with salted `scrypt` password hash |
| `POST /api/auth/login` | Public | Verifies password and returns signed HMAC Bearer token |
| `GET /api/auth/me` | `requireAuth` | Returns active logged-in user profile |
| `GET /api/customer/dashboard` | `requireAuth` | Fetches customer's consumption, bills, and payments |
| `POST /api/customer/consumption` | `requireAuth` | Logs new kWh reading & auto-issues unpaid bill |
| `POST /api/customer/payments` | `requireAuth` | Processes simulated payment (blocks duplicate payments) |
| `PUT /api/customer/profile` | `requireAuth` | Updates name, phone, and address in MongoDB |
| `POST /api/customer/bookmarks/:id` | `requireAuth` | Toggles saved energy-saving tip |
| `GET /api/admin/overview` | `requireAdmin` | Fetches all customers, bills, payments, and readings |
| `POST/PUT/DELETE /api/admin/customers` | `requireAdmin` | Full Customer CRUD |
| `POST/PATCH/DELETE /api/admin/bills` | `requireAdmin` | Issue bills, mark Paid, delete bills |
| `POST /api/admin/consumption` | `requireAdmin` | Log meter reading for any customer |
| `POST /api/admin/reset` | `requireAdmin` | Re-seeds MongoDB collections to default demo data |

---

## 4. How to Run
1. Add your MongoDB connection string in `.env` (either local `mongodb://127.0.0.1:27017/powershift` or your MongoDB Atlas URI).
2. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:5500/` in your browser.

---

## 5. Demo Accounts (Auto-Seeded in MongoDB)
- **Customer**: `user@powershift.demo` / `User123!`
- **Administrator**: `admin@powershift.demo` / `Admin123!`

  
