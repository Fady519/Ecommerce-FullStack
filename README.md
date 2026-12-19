<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1c1b19,100:b4532d&height=220&section=header&text=Velora%20Store&fontSize=48&fontColor=ffffff&fontAlignY=38&desc=Full-Stack%20E-Commerce%20%7C%20ASP.NET%20Core%20Web%20API%20%2B%20React%2019&descSize=16&descAlignY=58&descColor=f6e6dd" width="100%"/>

</div>

<div align="center">

[![Live Demo](https://img.shields.io/badge/🌐%20Live%20Storefront-Visit%20Now-0284C7?style=for-the-badge&logo=vercel&logoColor=white)](https://ecommerce-full-stack-nine.vercel.app)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Source%20Code-181717?style=for-the-badge&logo=github)](https://github.com/Fady519/Ecommerce-FullStack)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Fady%20Kaiser-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/fady-kaiser/)
[![Portfolio](https://img.shields.io/badge/Portfolio-Visit%20Now-6366F1?style=for-the-badge)](https://fady519.github.io/Portfolio-Fady/)

</div>

---

<div align="center">

## 🛍️ Velora — a full-stack online store, built like a real one.
**Onion Architecture · ASP.NET Core 10 Web API · React 19 · SQL Server · Output Caching · Stripe (test mode) + Cash on Delivery · Role-Based Access Control · Admin Console**

About 150 real products in 12 categories, prices in EGP, guest cart, infinite-scroll catalog and a light/dark design system.<br/>
Every endpoint is private unless it is listed as public, stock can't be oversold, uploads are validated by their real content,<br/>
and the API is rate limited, health-checked and sends strict security headers.

</div>

---

## 🖥️ Live Preview

<div align="center">

> 🔗 **Storefront:** [ecommerce-full-stack-nine.vercel.app](https://ecommerce-full-stack-nine.vercel.app)  
> 🧪 **Try it:** browse and fill the cart as a guest, then sign in with the [demo customer](#-demo-access) or create an account.

</div>

### 1. Modern Storefront & Dynamic Catalog
![Velora Home](docs/screenshots/01_home.png)

### 2. Multi-Filter Catalog, Live Search & Sorting
![Velora Catalog](docs/screenshots/02_catalog.png)

### 3. Product page & dark mode
![Product details](docs/screenshots/05_product_details.png)
![Dark mode](docs/screenshots/06_dark_mode.png)

### 4. Admin Console: Sales, Orders & Stock
![Admin Dashboard](docs/screenshots/03_admin_dashboard.png)

### 5. Swagger / OpenAPI docs (local development)
![Swagger API](docs/screenshots/04_swagger_api.png)

---

## ✨ Features

| Feature | Description |
|---|---|
| 🏗️ **Onion Architecture** | Separation of concerns across Domain, Persistence, Services, Services Abstraction and Presentation layers |
| 🔐 **Role-Based Access Control (RBAC)** | ASP.NET Core Identity with JWT Bearer tokens and role-based policies for `Admin` and `Customer`; every endpoint needs a login unless it is explicitly public (fallback policy, checked by a test) |
| 🗄️ **SQL Server Baskets & Output Caching** | Baskets stored in SQL Server (Baskets + BasketItems) with server-side pricing and owner-only access; catalog responses cached with ASP.NET Core Output Caching (5 min, tag-evicted on admin changes) |
| 🛍️ **Real catalog & real numbers** | About 150 products in 12 categories and 66 brands, seeded once on startup (idempotent upgrade of an existing database), with photos served by the API. Every number on the site (products, categories, brands, delivery prices, stock) comes from the database (`GET /api/products/stats`) |
| 📊 **Admin Dashboard** | Total sales and order count (non-cancelled orders), top 5 best sellers, low-stock alerts (stock ≤ 10) and order status management |
| 🏷️ **Catalog** | Server-side paging (up to 48 per page) with infinite scroll, category and brand filters, newest/price/name sorting and search by product or brand name; hidden products never reach the shop, a basket or an order, while the admin still sees and can re-publish them |
| 🛒 **Cart & Wishlist** | Guests can fill a cart and a wishlist; signing in moves them into the account. Quantities are capped by the real stock; cart prices are re-checked against the catalog. Signed-in baskets live on the server (owner-only, other users get 404) |
| 💳 **Payments** | Cash on Delivery, or card with **Stripe's Payment Element** (test mode): the order is reserved first, the card goes straight from the browser to Stripe, then the API asks Stripe itself before marking the order paid (plus a signature-verified webhook). The amount always comes from the server, discount included; cancelling an unpaid card order cancels its payment intent. Test card: `4242 4242 4242 4242` |
| 📦 **Orders & Address Management** | Atomic stock reservation (two customers can't buy the last piece), order status rules (e.g. Delivered can't go back to Pending; cancelling returns the stock), Egyptian mobile number for the courier, saved address pre-filled at checkout, customers can cancel an order until it is paid or shipped |
| 🏷️ **Discount codes** | Percentage or fixed-amount coupons with a minimum order, end date and usage limit, managed in the admin console. The discount is computed on the server and each use is counted atomically, so a limited code can't be over-used; a cancelled order gives its use back |
| ⭐ **Verified reviews** | Only customers whose order with the product was **delivered** can review it (one review each, editable); the catalog shows the real average and count, the admin can remove abusive reviews |
| 🌓 **Design system** | One set of colour tokens for light and dark mode (follows the device on the first visit, then remembers the choice), prices in Egyptian pounds everywhere, responsive down to small phones |
| 🛡️ **Security hardening** | Uploads checked by their real bytes (JPEG/PNG/WebP/GIF only, 2 MB, random names, client file name ignored), safe picture URLs, strict security headers and CSP, per-user/IP rate limits (global, login, checkout), Swagger off in production, no secrets in the repository |
| 🩺 **Operations** | `GET /health` checks the API and the database; Problem Details (RFC 9457) for every error; structured logging with **Serilog** (one line per request, daily log files on the server); a **k6** load-test script for the catalog |
| 🎭 **Automated Tests** | xUnit integration tests against a real SQL Server (endpoint access, uploads, overselling, order status rules, CORS…), Vitest component tests and Playwright end-to-end scenarios |

---

## 🏗️ Architecture & System Design

The backend follows **Onion Architecture** with the Repository, Unit of Work and Specification patterns:

```
┌────────────────────────────────────────────────────────┐
│               Presentation Layer                       │
│    ASP.NET Core 10 Web API · REST Controllers          │
│    JWT Authentication Middleware · RFC 9457 Errors     │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                Services Layer                          │
│    Business Services · Mapping · Specifications        │
│    Image Upload Service · Dashboard Analytics          │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│              Persistence Layer                         │
│    StoreDbContext · EF Core Migrations · SQL Server    │
│    JSON Data Seeders · Unit of Work · Basket Repository│
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│                Domain Layer                            │
│    Entities (Product, Brand, Type, Order, Basket)      │
│    Value Objects · Repository Contracts · Enums        │
└────────────────────────────────────────────────────────┘
```

---

## 👥 User Roles & Access Control

| Role | Permissions & Access Scope |
|---|---|
| **Administrator** | Full access to **Admin Console** (`/admin`): Add/edit/delete products with image upload, add/delete brands & categories, update order status, view sales totals, top sellers & low-stock alerts |
| **Customer** | Full shopping experience: cart and wishlist, discount codes, check out with Cash on Delivery (card checkout creates a Stripe test-mode PaymentIntent), track and cancel their orders (`/orders`), review products they received |
| **Visitor / Guest** | Browse and search the catalog, fill a cart and a wishlist, switch light/dark mode; signs in only to check out |

> 🧪 **Demo:** sign in with the [demo customer](#-demo-access) to try checkout and order tracking. The admin account is private, so nobody can change the live catalog or orders; the admin console is shown in the screenshots above.

---

## 📊 Admin Dashboard & Sales Stats

The integrated **Admin Console** reads its metrics from the database through the admin dashboard endpoint:

```
✦ Total Sales (EGP) & Total Orders (non-cancelled orders)
✦ Daily Sales for the Last 7 Days
✦ Top 5 Best-Selling Products
✦ Low-Stock Alerts (stock ≤ 10)
✦ Catalog Management (Image Upload, Pricing, Categories, Brands)
✦ Order Status Management (Pending, Payment Received, Shipped, Delivered, Cancelled)
```

---

## 🛠️ Tech Stack

<div align="center">

### Backend & Database
![C#](https://img.shields.io/badge/C%23-239120?style=for-the-badge&logo=csharp&logoColor=white)
![.NET 10](https://img.shields.io/badge/.NET%2010-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![ASP.NET Core Web API](https://img.shields.io/badge/ASP.NET%20Core%20Web%20API-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![EF Core](https://img.shields.io/badge/EF%20Core-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![SQL Server](https://img.shields.io/badge/SQL%20Server-CC2927?style=for-the-badge&logo=microsoftsqlserver&logoColor=white)
![JWT](https://img.shields.io/badge/JWT%20Bearer-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe%20(test%20mode)-635BFF?style=for-the-badge&logo=stripe&logoColor=white)

### Architecture & Patterns
![Onion Architecture](https://img.shields.io/badge/Onion%20Architecture-0284C7?style=for-the-badge)
![Repository Pattern](https://img.shields.io/badge/Repository%20Pattern-2563EB?style=for-the-badge)
![Unit of Work](https://img.shields.io/badge/Unit%20of%20Work-1D4ED8?style=for-the-badge)
![Specification Pattern](https://img.shields.io/badge/Specification%20Pattern-3B82F6?style=for-the-badge)
![SOLID](https://img.shields.io/badge/SOLID%20Principles-1E40AF?style=for-the-badge)
![Dependency Injection](https://img.shields.io/badge/Dependency%20Injection-0369A1?style=for-the-badge)

### Frontend & Styling
![React 19](https://img.shields.io/badge/React%2019-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![React Router 7](https://img.shields.io/badge/React%20Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer%20Motion-0055FF?style=for-the-badge&logo=framer&logoColor=white)
![Swiper](https://img.shields.io/badge/Swiper-6332F6?style=for-the-badge&logo=swiper&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)

### Testing & Quality Assurance
![xUnit](https://img.shields.io/badge/xUnit-512BD4?style=for-the-badge&logo=dotnet&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)
![Swagger](https://img.shields.io/badge/Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=black)

</div>

---

## 📁 Repository Structure

```
Ecommerce-FullStack/
│
├── E-commerce.Domain/               # Core business entities, contracts & repository interfaces
├── E-commerce.Persistence/          # DbContext, migrations, seeders, repository implementations
├── E-commerce.Services/             # Application logic, DTO mapping, specifications, image service
├── E-commerce.ServicesAbstraction/  # Service contracts & interfaces
├── E-commerce.Presentation/         # REST API Controllers (Catalog, Admin, Orders, Basket, Auth)
├── E-commerce.Shared/               # DTOs, query parameters, unified API responses
├── E-Commerce.Web/                  # API host Composition Root, DI registration, Swagger & Middleware
├── E-commerce.IntegrationTests/     # xUnit integration tests (WebApplicationFactory)
│
├── ecommerce-web/                   # Frontend SPA (React 19 + Vite)
│   ├── src/
│   │   ├── components/              # Headers, modals, sliders, UI controls, Context providers
│   │   ├── page/                    # Home, Catalog, Product Details, Cart, Admin, Checkout, Orders
│   │   ├── services/                # Strongly-typed API client (universal fetch wrapper)
│   │   └── test/                    # Unit and component tests (Vitest)
│   └── e2e/                         # Playwright automated End-to-End user journeys
│
├── load-tests/                      # k6 load test of the public catalog
└── docs/                            # Screenshots
```

> 📦 **Catalog data:** product names, descriptions and photos come from [DummyJSON](https://github.com/Ovi/DummyJSON) (MIT licence); prices are converted to EGP. Ratings and reviews from that dataset are deliberately not shown.
>
> 🕰️ **Version history:** the first version of the project is kept on the [`v1`](https://github.com/Fady519/Ecommerce-FullStack/tree/v1) branch and tag. `main` is the hardened version.

---

## 🚀 Getting Started

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js (v18+) & npm](https://nodejs.org/)
- SQL Server (local default instance `Server=.`)

### 1. Backend Setup
```bash
# 1. Clone the repository
git clone https://github.com/Fady519/Ecommerce-FullStack.git
cd Ecommerce-FullStack

# 2. Restore dependencies and set the required secrets
dotnet restore
dotnet user-secrets set "JWTOptions:SecretKey" "<random value, 32+ chars>" --project E-Commerce.Web
dotnet user-secrets set "AdminUser:Email" "<admin email>" --project E-Commerce.Web
dotnet user-secrets set "AdminUser:Password" "<admin password>" --project E-Commerce.Web
dotnet user-secrets set "Stripe:SecretKey" "sk_test_..." --project E-Commerce.Web

# 3. Run the API (Development applies migrations + seed data on startup)
dotnet run --project E-Commerce.Web
# optional demo data: set "DemoData:Password", then: dotnet run --project E-Commerce.Web -- --seed-demo

# The API will be live at http://localhost:5163 with Swagger at /swagger (Development only)
```

> **Production settings:** `E-Commerce.Web/appsettings.Production.json` is not in the repository because it holds the real connection string and keys. Copy `appsettings.Production.example.json` to that name on the machine you publish from, or set the same keys as environment variables on the host.

### 2. Frontend Setup
```bash
# 1. Navigate to frontend
cd ecommerce-web

# 2. Install dependencies
npm install

# 3. Launch Vite development server
npm run dev

# The storefront will be live at http://localhost:5173
```

---

## 🔑 Demo Access

| Role | Email | Password | Access Highlights |
|---|---|---|---|
| **Demo Customer** | `customer@demo.store` | `Demo@Store2026` | Cart, Wishlist, Checkout, Order Tracking |

The admin account is private: its email and password are set only as secrets (`AdminUser:Email`, `AdminUser:Password`) and are never in the code.

---

## 🧪 Automated Testing

```bash
# Backend: xUnit integration tests (needs a local SQL Server, Server=.)
dotnet test

cd ecommerce-web

# Run Vitest unit & component tests
npm run test

# Run Playwright E2E scenarios (browse, search & infinite scroll; guest cart kept after sign-in; admin console) — needs the API and the Vite dev server running.
# The admin scenario runs only when E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are set.
npm run test:e2e

# Run all test suites combined
npm run test:all
```

### Load test (k6)

`load-tests/catalog.js` simulates 50 shoppers browsing at once (home, categories with infinite scroll, search, product pages and reviews) and fails if more than 1% of requests error or the 95th percentile is above 500 ms. Run it against a local API with the per-IP rate limit raised (the script explains how), because from one machine the live API's limit of 300 requests per minute per IP would be measured instead:

```bash
k6 run load-tests/catalog.js
```

---

<div align="center">

[![LinkedIn](https://img.shields.io/badge/LinkedIn-Fady%20Kaiser-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/fady-kaiser/)
[![GitHub](https://img.shields.io/badge/GitHub-Fady519-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Fady519)
[![Portfolio](https://img.shields.io/badge/Portfolio-Live%20Now-6366F1?style=for-the-badge)](https://fady519.github.io/Portfolio-Fady/)

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:1c1b19,100:b4532d&height=100&section=footer" width="100%"/>

**⭐ If this project impressed you, drop a star on GitHub — it means a lot!**

</div>
