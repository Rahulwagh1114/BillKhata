# BillKhata

A billing and invoicing web app for small businesses. Create invoices, track customer udhaar (credit), manage products, and send PDF bills to customers automatically.

**Live demo:** [https://bill-khata-murex.vercel.app]  
**Backend API:** []

## Screenshots

[Add 3 to 4 screenshots here: landing page, dashboard, invoice, customer ledger]

## Features

**Accounts and security**
- Register with email OTP verification (Brevo), then login
- JWT access token (15 min) plus refresh token in an httpOnly cookie, with rotation
- Refresh tokens are stored only as SHA-256 hashes; sessions expire after 12 hours of inactivity
- Every record belongs to one business (multi-tenant), so one business never sees another's data
- Rate limiting on login, register and OTP routes

**Billing**
- Create invoices with multiple items, discount, due date and notes
- Payment status: paid, partial or unpaid, with automatic due calculation
- Record a later payment on an invoice (unpaid becomes partial or paid)
- Totals are always calculated on the server, never trusted from the browser
- Invoice and customer amounts are saved together in a MongoDB transaction

**Customers and products**
- Customer list with search, total, paid and pending amounts
- Customer ledger with invoice history and filters
- Product management: add, edit, soft delete, low stock badge

**Dashboard**
- Total sales, received, pending and invoice count for any selected month
- Daily sales chart for that month
- Invoice list with status filters and a detail popup

**PDF and WhatsApp**
- Invoice PDFs generated on the server (PDFKit), including Hindi and Marathi labels
- Optional automatic sending through the WhatsApp Cloud API using approved templates (needs a Meta business setup)

**Other**
- Responsive UI with a sidebar and hamburger menu
- Hindi, Marathi and English support (react-i18next)
- Animated landing page

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React, Vite, React Router, Axios, Recharts, react-i18next |
| Backend | Node.js (ESM), Express, Mongoose |
| Database | MongoDB Atlas |
| Auth | JWT, bcryptjs, cookie-parser |
| Email | Brevo API |
| PDF | PDFKit with Noto Sans Devanagari |
| Messaging | WhatsApp Cloud API |
| Hosting | Vercel (frontend), Render (backend) |

## Project structure

```
backend/
  controllers/   route logic
  models/        Mongoose schemas
  routes/        Express routers
  middlewares/   auth, rate limit
  services/      email, OTP, WhatsApp
  utils/         PDF and OTP helpers
  fonts/         Noto Sans Devanagari
  server.js
frontend/
  src/
    components/  landing page, dashboard, pages
    locales/     en, hi, mr translations
    api.jsx      axios instance
```

## Getting started

**Requirements:** Node.js 18 or newer, a MongoDB Atlas database.

```bash
# backend
cd backend
npm install
npm start

# frontend (new terminal)
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and the backend on `http://localhost:8080`.

## Environment variables

**backend/.env**

```
PORT=8080
NODE_ENV=development
MONGO_URL=mongodb+srv://...
JWT_SECRET=...
JWT_REFRESH_SECRET=...

# email OTP
BREVO_API_KEY=...
BREVO_SENDER_EMAIL=...
BREVO_SENDER_NAME=BillKhata
OTP_SECRET=...

# optional: WhatsApp Cloud API
WHATSAPP_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
WHATSAPP_TEMPLATE_NAME=invoice_document
WHATSAPP_API_VERSION=v23.0
```

**frontend/.env**

```
VITE_API_URL=http://localhost:8080/api/billkhata
```

Never commit `.env` files.

## API overview

Base path: `/api/billkhata`. Routes marked with a lock need `Authorization: Bearer <accessToken>`.

| Method | Route | Description |
|---|---|---|
| POST | `/register` | Create an unverified account and send an OTP |
| POST | `/verify-email` | Verify the OTP and log in |
| POST | `/resend-otp` | Send a new OTP |
| POST | `/login` | Login |
| POST | `/refresh` | Get a new access token from the cookie |
| GET | `/logout` 🔒 | Logout |
| GET | `/loginDetail` 🔒 | Current business details |
| GET | `/dashboard/stats?month=&year=` 🔒 | Monthly totals and daily sales |
| POST | `/invoice/create` 🔒 | Create an invoice |
| GET | `/invoicesAll` 🔒 | All invoices |
| GET | `/customer/:id/invoices` 🔒 | Invoices of one customer |
| PATCH | `/invoice/:id/payment` 🔒 | Record a payment |
| GET | `/products` 🔒 | List products |
| POST | `/products/addProduct` 🔒 | Add a product |
| PATCH | `/products/update/:id` 🔒 | Update a product |
| DELETE | `/products/delete/:id` 🔒 | Delete a product |

See the `routes/` folder for the customer routes.

## Deployment

- **Backend (Render):** add all backend environment variables and set `NODE_ENV=production`. The server uses `trust proxy`, and cookies use `sameSite: none` with `secure` in production.
- **Frontend (Vercel):** set `VITE_API_URL` to the Render URL plus `/api/billkhata`, then redeploy. Add a `vercel.json` rewrite so page refreshes do not return 404.
- **CORS:** add the Vercel domain to `allowedOrigins` in `server.js`.

## Roadmap

- UPI QR and a pay link on every invoice
- Automatic udhaar reminders
- GST invoices and reports
- Payments and Reports pages
- Share-on-WhatsApp fallback (download the PDF and share it)
- Each business connects its own WhatsApp number

## Author

[Rahul wagh] · GitHub:-[github.com/rahulwagh1114] · LinkedIn:-[linkedin.com/in/rahulwagh1114]