# Product Requirements Document (PRD)

**Product:** E-Commerce Platform with Admin Dashboard, Affiliate Program and Multi-Level Marketing (MLM) **Stack:** Next.js (frontend + admin), NestJS (backend API), PostgreSQL (database) **Version:** 1.0 (Draft) **Date:** December 1, 2026

---

## 1. Executive Summary

We are building a self-hosted e-commerce platform similar in capability to WooCommerce, but with two built-in growth engines: an **Affiliate Program** (cookie-based link tracking) and a **Multi-Level Marketing (MLM) commission system** (a referral tree with configurable levels, e.g. 3%, 2%, 1%).

The product has three surfaces:

1. **Admin Dashboard** (Super Admin back office): products, categories, orders, payments, customers, affiliate, MLM, CMS (sliders, pages), reports, settings.
2. **Storefront** (public website): dynamic header and slider, category and product sections, shop, product pages, cart, checkout, static pages.
3. **Customer Portal** (logged-in clients): orders, profile, affiliate links, referral tree, earnings, payouts.

This PRD covers the full product vision. **Phase 1 (current)** delivers the Next.js frontend and dashboard UI with a clean API contract, so NestJS and PostgreSQL can be plugged in afterwards.

## 2. Goals and Non-Goals

### 2.1 Goals

- Give the Super Admin a WooCommerce-like experience to manage a full catalog and orders.
- Support Moroccan and international payment methods: **PayPal, Cash on Delivery (COD), Bank Wire Transfer, YouCan Pay**.
- Let every customer optionally become an **affiliate** and earn commissions on sales they refer.
- Let the admin run a **multi-level commission program** with configurable levels, percentage or fixed amounts, and visualize the referral tree.
- Make the storefront fully **dynamic**: sliders, homepage sections, menus and pages managed from the dashboard.
- Be fast, SEO-friendly, mobile-first, and multilingual-ready (Arabic RTL, French, English).

### 2.2 Non-Goals (v1)

- Multi-vendor marketplace (several sellers). Only one store owner.
- Native mobile apps (the site is a responsive PWA-ready web app).
- Complex ERP features (purchasing, warehouse transfers, accounting ledgers).
- Automated payouts to bank accounts (v1 payouts are approved and marked paid manually).

## 3. User Roles

| Role | Description | Key Permissions |
| --- | --- | --- |
| Super Admin | Store owner | Everything, including settings, MLM rules, cookie duration, roles |
| Admin / Manager | Staff | Catalog, orders, customers, reports (no settings or payment keys) |
| Support / Order Processor | Staff | View and update orders, notes, shipping status |
| Customer | Registered buyer | Buy, manage profile and addresses, view orders |
| Affiliate | Customer who joined the program | Generate links, see clicks, conversions, earnings, request payouts |
| MLM Member | Customer with a sponsor and/or downline | See own tree, level earnings, team sales |
| Guest | Anonymous visitor | Browse, guest checkout (configurable) |

A customer can hold Customer, Affiliate and MLM Member roles at the same time. Roles are managed with **RBAC** (role-based access control) and granular permissions.

## 4. Product Scope Overview

| Module | Phase |
| --- | --- |
| Catalog (products, categories, media) | 1 |
| Orders and checkout | 1 |
| Payments (COD, Wire, PayPal, YouCan Pay) | 1 to 2 |
| Storefront and CMS (sliders, pages, menus) | 1 |
| Customer portal | 1 |
| Reports and stats | 2 |
| Affiliate program | 2 |
| MLM engine and tree map | 2 |
| Settings (SMTP, emails, store info) | 1 |
| Payout management | 3 |

## 5. System Architecture

### 5.1 High-Level

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, React Query (TanStack), Zustand for cart state. Storefront uses SSR/ISR for SEO; dashboard is a protected client-heavy area.
- **Backend:** NestJS (REST API, optionally GraphQL later), modular architecture, class-validator DTOs, Swagger/OpenAPI.
- **Database:** PostgreSQL with Prisma or TypeORM. Migrations versioned.
- **Cache and queues:** Redis plus BullMQ for emails, commission calculation, webhooks, report aggregation.
- **Storage:** S3-compatible (or local disk in dev) for product images, with image optimization.
- **Auth:** JWT access token plus refresh token (httpOnly cookies), password hashing with Argon2/bcrypt, optional 2FA for admins.
- **Deployment:** Docker Compose (Next.js, NestJS, Postgres, Redis, Nginx). CI/CD with GitHub Actions.

### 5.2 Suggested Monorepo Structure

```
/apps
  /web        → Next.js (storefront + customer portal + admin dashboard)
  /api        → NestJS backend (later)
/packages
  /types      → shared TypeScript types / zod schemas
  /ui         → shared components
```

### 5.3 Phase 1 Strategy (Next.js only)

Because the NestJS backend is not ready yet, Phase 1 builds all screens against a **typed API client layer** (`/lib/api`) with mock data (JSON or Next.js route handlers). When NestJS is ready, only the client base URL and adapters change. All types are defined once in `/packages/types` and shared.

### 5.4 Route Map (Next.js)

- Storefront: `/`, `/shop`, `/category/[slug]`, `/product/[slug]`, `/cart`, `/checkout`, `/about`, `/contact`, `/page/[slug]`, `/search`
- Auth: `/login`, `/register?ref=CODE`, `/forgot-password`
- Customer portal: `/account`, `/account/orders`, `/account/addresses`, `/account/affiliate`, `/account/network`, `/account/earnings`, `/account/payouts`
- Admin: `/admin`, `/admin/products`, `/admin/categories`, `/admin/orders`, `/admin/customers`, `/admin/payments`, `/admin/affiliate`, `/admin/mlm`, `/admin/cms`, `/admin/reports`, `/admin/settings`

## 6. Functional Requirements

### 6.1 Catalog Management

**Product fields**

- Title, slug (auto-generated, editable for SEO)
- Short description (plain or limited rich text) and long description (rich text editor with images)
- SKU, stock quantity, stock status, manage stock on/off, low-stock threshold
- **Regular price** and **promotional (sale) price**, with optional sale schedule (start and end date)
- **Featured image** (one) and **gallery images** (multiple, drag-and-drop reorder)
- Categories and sub-categories (multi-select), tags
- Product type: Simple (v1), Variable (size, color; v1.5), Digital (v2)
- Weight and dimensions (for shipping)
- Status: Draft, Published, Private
- SEO: meta title, meta description, OG image
- Per-product affiliate commission override and MLM commission override (optional)

**Categories**

- Unlimited nested hierarchy (category, sub-category, sub-sub-category) using a parent reference
- Name, slug, description, image, display order, visibility, SEO fields
- Drag-and-drop tree reordering in the dashboard

**Dashboard features**

- Product list with search, filters (category, status, stock), bulk actions (publish, delete, change category), quick edit
- CSV import and export
- Duplicate product

**Acceptance criteria**

- Admin can create a product with all fields above and see it live on the storefront within seconds.
- If a sale price is set, the storefront shows the regular price struck through and a sale badge.
- Deleting a category with products requires choosing a destination category.

### 6.2 Orders

- Order list with filters by status, date range, payment method, customer, affiliate, search by order number.
- Statuses: Pending Payment, Awaiting Wire Transfer, Processing, On Hold, Shipped, Delivered, Completed, Cancelled, Refunded, Failed.
- Order detail: items, totals, taxes, shipping, discounts, customer notes, admin notes, timeline of status changes, payment details, attribution (affiliate and MLM sponsor chain), commissions generated.
- Actions: change status, edit items before payment, add note, resend confirmation email, print invoice and packing slip (PDF), refund (full or partial), manually create an order.
- Email notifications on each key status change (templates editable in Settings).

### 6.3 Cart and Checkout (Storefront)

- Persistent cart (local storage for guests, server-side for logged-in users, merged at login).
- Coupons: percentage or fixed, per product/category, usage limits, expiry.
- Checkout steps: billing/shipping address, shipping method, payment method, review, confirmation.
- Guest checkout can be turned on or off in Settings.
- Shipping: flat rate, free shipping above a threshold, zones by country/city (Morocco cities in v1).
- Taxes: configurable VAT percentage, prices inclusive or exclusive.

### 6.4 Payments

The admin can enable or disable each method, set title, description, fees, minimum and maximum order amounts, and restrict by country.

| Method | Behavior |
| --- | --- |
| **Cash on Delivery (COD)** | Order goes to Processing. Payment marked paid when delivery is confirmed by staff. Optional COD fee, city restrictions. |
| **Wire / Bank Transfer** | Order is Awaiting Wire Transfer. Bank details shown on the thank-you page and in the email. Admin confirms receipt (optionally customer uploads proof). |
| **PayPal** | PayPal Checkout (Orders API v2). Server creates the order, customer approves, server captures. Webhook confirms payment. Sandbox and live keys in Settings. |
| **YouCan Pay** | Integrates with YouCan Pay (docs: https://docs.youcan.shop/youcan-pay/introduction). Server creates a payment token with the order amount, the frontend completes payment via the YouCan Pay JS SDK or hosted page, then a webhook and server verification mark the order paid. Sandbox mode and keys (public and private) in Settings. |

**Rules**

- Private keys are stored encrypted and never sent to the browser.
- All payment confirmations are verified server-side; the browser redirect alone never marks an order paid.
- Webhooks are idempotent and signature-verified, with a log of every payment event.
- Payments table records transaction ID, amount, currency, method, status, and raw gateway response.

### 6.5 Customer Portal

- Registration and login (email and password; Google login optional later), email verification, password reset.
- Dashboard overview: recent orders, wallet balance (earnings), referral code.
- Orders list and detail, reorder, download invoice, track status.
- Profile, saved addresses, change password.
- Tabs for **Affiliate**, **My Network**, **Earnings**, and **Payouts** (see below).
- Customer chooses to **buy directly** (normal) and/or **join the Affiliate Program** with one click (admin can require approval).

### 6.6 Affiliate Program

**Concept:** Any approved affiliate can promote the store and earn a commission on orders from visitors who arrive through their link.

**Link generator (portal)**

- Generate a link to: the homepage, a **category**, or a **specific product**.
- Format example: `https://store.com/product/red-shoes?ref=AFF123`. Short links optional (`/r/AFF123-xyz`).
- Copy button, QR code, and ready-to-share social buttons.
- Stats per link: clicks, unique visitors, conversions, revenue, commission.

**Cookie tracking**

- When a visitor lands with `?ref=CODE`, the site validates the code and sets a first-party cookie `aff_ref` (httpOnly, Secure, SameSite=Lax).
- **Cookie duration is configurable by the Super Admin** in Settings (default 30 days; supports 1 to 365 days).
- Attribution model: **last click wins** by default (admin can switch to first click).
- At checkout, the order stores the affiliate ID from the cookie. Self-referral (an affiliate buying with their own link) is blocked by default (toggle).
- Clicks are logged with timestamp, IP hash, user agent, landing page, and referrer for fraud analysis.
- Cookie consent banner integration (GDPR-style) so tracking only starts when allowed, if the admin enables that option.

**Commission settings (Admin → Affiliate)**

- Global default: percentage or fixed amount per order or per item.
- Overrides per category, per product, and per affiliate.
- Commission is calculated on the **net product total** (excluding shipping and taxes; configurable).
- Commission status flow: Pending → Approved (after a hold period, e.g. 14 days, to allow returns) → Paid. Cancelled or Reversed if the order is refunded.
- Minimum payout threshold and payout methods (bank transfer, PayPal, wallet credit).
- Admin can approve or reject affiliates, ban fraud, and see all links, clicks, and conversions.

### 6.7 MLM (Multi-Level Marketing) Module

**Concept:** Every member has one **sponsor** (the person whose referral link or code they registered with). When a member makes a qualifying purchase, their upline earns commissions at each level.

**Tree rules**

- Each user has `sponsor_id` (nullable for the root/company). The sponsor is set once at registration (via `?ref=CODE` or a referral code field) and is locked afterwards (only Super Admin can reassign).
- The tree is a single tree, with no cycles; a user cannot be their own ancestor.
- Depth is configurable (initial **3 levels**, expandable).

**Commission configuration (Admin → MLM tab)**

- Add, edit, delete **levels**. Each level has: level number, commission type (**percentage** or **fixed amount**), value, and active toggle.
- Default seed:

| Level | Type | Value |
| --- | --- | --- |
| 1 (direct sponsor) | Percentage | 3% |
| 2 | Percentage | 2% |
| 3 | Percentage | 1% |

- Optional rules: minimum order amount, require the upline to have made a purchase in the last X days ("active member"), per-product or per-category override, cap per order, and "exclude products" flag.
- Calculation base: net product total after discounts (configurable).

**Commission example**

Customer D (sponsor C, whose sponsor is B, whose sponsor is A) buys a 1,000 MAD order. Commissions: C earns 3% = 30, B earns 2% = 20, A earns 1% = 10.

**Tree map (visual network)**

- Interactive tree visualization in both Admin (any user, full network) and Customer Portal (own downline only).
- Features: expand and collapse nodes, zoom and pan, search by name or email, level filter, node shows avatar, name, join date, personal sales, team sales, status. Click a node for details (orders, earnings generated for the upline).
- Views: tree view (org chart) and list/table view with export to CSV.
- Implemented with a graph library (React Flow, D3 hierarchy, or similar). Large trees load lazily (children fetched on expand). Backend uses recursive CTEs or a closure table in PostgreSQL for fast descendants queries.

**Portal tab "My Network"**

- Referral code and link, count of members per level, total team sales, earnings per level, and the interactive tree.

### 6.8 Interaction Between Affiliate and MLM

Both programs may pay on the same order. The admin chooses the policy in Settings:

1. **Stack (default):** the affiliate commission and the MLM commissions are both paid.
2. **Affiliate priority:** if an order has an affiliate attribution, only the affiliate commission is paid; otherwise MLM applies.
3. **MLM only** or **Affiliate only**.

The order detail page shows a clear commission breakdown, and every commission row stores the rule used (for audit).

### 6.9 Commission Engine (Backend Logic)

1. Triggered when an order's payment is confirmed (or when marked completed, configurable).
2. Creates commission records in **Pending** with the hold period.
3. A scheduled job (cron/BullMQ) moves Pending → Approved after the hold period.
4. On refund or cancellation, related commissions are reversed (negative entries keep an audit trail).
5. Approved commissions are credited to the user's **wallet**; the user can request a payout above the minimum; the admin approves and marks as Paid.
6. All steps are written to a **ledger** (wallet transactions): credit, debit, reversal, payout.

### 6.10 CMS and Dynamic Storefront

Everything below is managed from **Admin → CMS / Appearance**.

- **Homepage Slider:** unlimited slides with image (desktop and mobile versions), title, subtitle, button text and link, overlay color, order, schedule, active toggle, and animation type.
- **Homepage Builder (sections/blocks):** ordered, toggleable blocks, for example: Hero slider, Category grid, Featured products carousel, New arrivals, Best sellers, On-sale products, Promo banners, Single-category product row, Brand logos, Testimonials, Newsletter signup, Custom HTML. Each block has its own title, source (category, tag, manual selection), item count, and layout (carousel or grid or card style).
- **Menus:** header menu, footer menus, with drag-and-drop and nested items (pages, categories, custom links).
- **Pages:** About, Contact, Terms, Privacy, FAQ, and custom pages using a rich text or block editor, with SEO fields. Contact page includes a form that stores messages in the dashboard and emails the admin.
- **Site identity:** logo, favicon, colors, fonts, announcement bar, footer content, social links.

### 6.11 Storefront Features

- **Header:** logo, search with suggestions, category mega-menu, account, cart with mini-cart drawer, language and currency switch.
- **Shop page:** product grid with filters (category, price range, rating, availability), sorting, pagination or infinite scroll.
- **Category page:** breadcrumbs, sub-category chips, filtered products.
- **Product page:** gallery with zoom, price (regular and sale), stock status, short description, add to cart with quantity, long description tabs, related products, reviews (v1.5), share buttons, affiliate attribution via URL.
- **Footer:** newsletter, links, contact info, payment icons.
- Product card variants: standard card, minimal card, card with quick view, and horizontal card.
- Performance targets: Lighthouse 90+ on mobile, images through `next/image`, ISR with on-demand revalidation when the admin updates content.

### 6.12 Statistics and Reports

**Dashboard home:** today's, week's and month's sales, orders, new customers, average order value, conversion rate, top products, low-stock alerts, recent orders, sales chart, affiliate and MLM commission overview.

**Reports (with date range, export CSV/PDF):**

- Sales: by day, product, category, payment method, coupon.
- Orders: by status, refunds, cancellation rate.
- Customers: new vs returning, top customers, lifetime value.
- Stock: low stock and out of stock.
- Taxes and shipping collected.
- **Affiliate:** clicks, conversions, conversion rate, top affiliates, top links, commissions by status.
- **MLM:** members per level, team sales, commissions per level, top earners, growth over time.
- **Payouts:** requested, approved, paid, outstanding liability.

### 6.13 Settings

Organized in tabs:

- **General:** store name, logo, address, phone, support email, default language, timezone, currency, and number format.
- **Email / SMTP:** host, port, encryption (TLS/SSL), username, password (encrypted), from name and address, "Send test email" button.
- **Email templates:** order confirmation, shipped, completed, wire instructions, welcome, password reset, affiliate approved, commission earned, payout paid. Editable with placeholders such as `{order_number}` and `{customer_name}`.
- **Payments:** enable and configure PayPal, COD, Wire (bank details), YouCan Pay (keys, sandbox toggle).
- **Shipping and Tax:** zones, rates, free shipping threshold, VAT.
- **Checkout:** guest checkout, required fields, terms checkbox.
- **Affiliate:** enable program, **cookie duration (days)**, attribution model, self-referral block, default commission, hold period, minimum payout, auto-approval of affiliates.
- **MLM:** enable program, levels link, calculation base, active-member rule, policy with affiliate.
- **SEO and Analytics:** default meta, sitemap, robots, Google Analytics, Meta Pixel IDs.
- **Users and Roles:** staff accounts, role permissions.
- **Legal and Privacy:** cookie consent text, privacy and terms pages.
- **Maintenance:** maintenance mode, backups, activity logs.

## 7. Data Model (PostgreSQL, Core Tables)

- `users` (id, name, email, phone, password\_hash, role, status, referral\_code, sponsor\_id, affiliate\_status, created\_at)
- `addresses` (id, user\_id, type, name, phone, country, city, line1, line2, postal\_code)
- `categories` (id, parent\_id, name, slug, image, sort\_order, status, seo fields)
- `products` (id, title, slug, short\_description, long\_description, sku, regular\_price, sale\_price, sale\_start, sale\_end, stock\_qty, stock\_status, featured\_image, status, seo fields, affiliate\_override, mlm\_override)
- `product_images` (id, product\_id, url, sort\_order)
- `product_categories` (product\_id, category\_id)
- `orders` (id, number, user\_id, status, subtotal, discount, shipping, tax, total, currency, payment\_method, payment\_status, affiliate\_id, sponsor\_chain\_snapshot, billing/shipping JSON, notes)
- `order_items` (id, order\_id, product\_id, name, qty, unit\_price, total)
- `payments` (id, order\_id, method, transaction\_id, amount, status, raw\_response, created\_at)
- `coupons`, `shipping_zones`, `shipping_rates`, `tax_rules`
- `affiliate_profiles` (user\_id, code, status, payout\_method, payout\_details)
- `affiliate_links` (id, affiliate\_id, target\_type, target\_id, url, short\_code)
- `affiliate_clicks` (id, affiliate\_id, link\_id, ip\_hash, user\_agent, landing\_url, created\_at)
- `mlm_levels` (id, level, type, value, active)
- `user_tree` (closure table: ancestor\_id, descendant\_id, depth) for fast network queries
- `commissions` (id, order\_id, beneficiary\_id, source, level, type, rate\_or\_amount, base\_amount, amount, status, approved\_at)
- `wallet_transactions` (id, user\_id, type, amount, reference\_type, reference\_id, balance\_after)
- `payout_requests` (id, user\_id, amount, method, status, processed\_by, processed\_at)
- `sliders`, `homepage_blocks`, `menus`, `menu_items`, `pages`, `contact_messages`
- `settings` (key, value JSON, is\_secret), `email_templates`, `audit_logs`

All monetary values use `NUMERIC(12,2)`, never floats. Soft deletes where relevant, and indexes on slugs, foreign keys, status and dates.

## 8. API Outline (NestJS REST, `/api/v1`)

- **Auth:** `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/forgot-password`
- **Catalog:** `GET/POST/PATCH/DELETE /products`, `/categories`, `POST /media/upload`
- **Storefront public:** `GET /store/home`, `/store/products`, `/store/categories`, `/store/pages/:slug`
- **Cart and orders:** `POST /checkout`, `GET /orders`, `PATCH /orders/:id/status`, `POST /orders/:id/refund`
- **Payments:** `POST /payments/paypal/create`, `/payments/paypal/capture`, `POST /payments/youcanpay/token`, `POST /webhooks/paypal`, `/webhooks/youcanpay`
- **Affiliate:** `POST /affiliate/join`, `GET/POST /affiliate/links`, `GET /affiliate/stats`, `POST /track/click`
- **MLM:** `GET/PUT /admin/mlm/levels`, `GET /mlm/tree/:userId?depth=&cursor=`, `GET /mlm/stats`
- **Earnings:** `GET /wallet`, `POST /payouts`, `PATCH /admin/payouts/:id`
- **CMS:** CRUD for `/sliders`, `/blocks`, `/menus`, `/pages`
- **Reports:** `GET /reports/sales|orders|customers|affiliate|mlm`
- **Settings:** `GET/PUT /settings/:group`, `POST /settings/smtp/test`

## 9. Non-Functional Requirements

- **Security:** OWASP Top 10 compliance, rate limiting, CSRF protection, input validation, encrypted secrets, signed webhooks, audit log of admin actions, HTTPS only, least-privilege RBAC.
- **Performance:** API p95 under 300 ms for catalog reads; storefront LCP under 2.5 s; tree queries paginated and lazy.
- **Scalability:** stateless API, Redis cache, background jobs for heavy work.
- **Reliability:** daily DB backups, idempotent webhooks, retry for emails and jobs.
- **Accessibility and i18n:** WCAG 2.1 AA basics, RTL support for Arabic, translation files, multi-currency (MAD default, USD and EUR display).
- **Observability:** structured logging, error tracking (Sentry), health check endpoints.
- **Testing:** unit tests for the commission engine (critical), e2e tests for checkout and payments, Playwright for key flows.

## 10. UX Guidelines

- Clean, modern, mobile-first interface, with a consistent design system (Tailwind plus shadcn/ui).
- Admin: collapsible left sidebar (Dashboard, Products, Categories, Orders, Customers, Payments, Affiliate, MLM, CMS, Reports, Settings), top bar with search, notifications and profile; light and dark themes.
- Tables with filters, bulk actions, and empty and loading states.
- Confirmation dialogs for destructive actions; toast feedback.

## 11. Legal and Compliance Considerations

- **MLM regulation:** Multi-level programs are regulated in many countries, and structures that pay primarily for recruitment rather than real product sales can be treated as pyramid schemes. This design pays commissions only on **actual product purchases**, which is the safer model, but the owner should obtain **legal advice for Morocco and every target market** before launch, including income disclaimers.
- Privacy: consent for cookies and tracking, privacy policy, data export and deletion on request.
- Tax and invoicing requirements per country; keep invoices numbered sequentially.
- Payment compliance: card data is never stored; processed only by PayPal and YouCan Pay.

## 12. Roadmap and Milestones

| Phase | Deliverables |
| --- | --- |
| **Phase 0: Foundation (1 week)** | Repo setup, design system, layout shells (storefront, portal, admin), shared types, mock API layer |
| **Phase 1: Storefront and Catalog (3 to 4 weeks)** | Dynamic header, slider, homepage blocks, shop, category, product pages, cart, checkout UI, static pages; admin products, categories, CMS (sliders, pages, menus) |
| **Phase 2: Orders, Payments, Settings (3 weeks)** | Orders management, COD, Wire, PayPal, YouCan Pay integration, SMTP and email templates, settings tabs, customer portal basics |
| **Phase 3: Affiliate (2 to 3 weeks)** | Affiliate signup, link generator, cookie tracking with configurable duration, commissions, wallet, stats |
| **Phase 4: MLM (3 weeks)** | Sponsor tree, level configuration, commission engine, interactive tree map (admin and portal), MLM reports |
| **Phase 5: Reports and Payouts (2 weeks)** | Full reports, CSV/PDF export, payout workflow |
| **Phase 6: Hardening and Launch (2 weeks)** | Security review, performance, QA, backups, deployment |

Backend (NestJS and PostgreSQL) work runs in parallel from Phase 1, module by module, replacing the mocks.

## 13. Success Metrics

- Admin can publish a product with images and see it on the storefront in under 2 minutes.
- Checkout conversion rate and average order value tracked from day one.
- 100% of paid orders generate correct commissions (verified by automated tests).
- Affiliate attribution accuracy above 98% within the configured cookie window.
- Percentage of customers joining the affiliate program and active affiliate share.
- Storefront Lighthouse performance score of 90 or above.

## 14. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Commission calculation errors | Ledger-based design, unit tests, audit trail, admin recalculation tool |
| Affiliate fraud (self-referral, fake clicks) | Self-referral block, IP and click analysis, hold period, manual approval |
| Deep tree performance | Closure table, pagination, lazy loading |
| Regulatory issues with MLM | Commission only on real sales, legal review, disclaimers |
| Payment gateway changes | Payment provider abstraction layer (adapter pattern) |
| Scope creep | Strict phase gating and a v1 non-goals list |

## 15. Open Questions

1. Which currencies and languages are required at launch (MAD, EUR, USD; Arabic, French, English)?
2. Should affiliate commission and MLM commission stack on the same order (default: yes)?
3. Are MLM commissions paid on the member's own purchases (personal volume) or only on the downline?
4. What is the hold period before commissions become withdrawable, and the minimum payout amount?
5. Is the MLM commission paid when the order is paid, or only once it is delivered (important for COD)?
6. Do we need variable products (size, color) in v1?
7. Shipping providers to integrate later (Amana, Aramex, etc.)?

## 16. Next Steps

1. Validate this PRD and answer the open questions.
2. Approve the design direction (colors, logo, layout inspirations).
3. Start Phase 0 and Phase 1 in Next.js with mock data and shared types.
4. Prepare the NestJS module skeleton and PostgreSQL schema in parallel.
