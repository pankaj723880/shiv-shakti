# Shiv Shakti Pickup & Kirana Store (Web App)

A mobile-first, responsive web application for **Shiv Shakti Pickup & Kirana Store**, built with React, Vite, Tailwind CSS, and Firebase Firestore. It achieves exact feature and UI parity with the Android app and maintains real-time synchronization with both platforms.

---

## Features

1. **Exact Feature & UI Parity**:
   - **Theme Colors**: `#0F172A` (Dark Navy header/background), `#F4F6F8` (App background), `#FFFFFF` (Card background), `#15803D` (Grocery Green).
   - **Home Screen**: Live store status banner (Open/Closed), search bar, featured/clearance specials, and category grid.
   - **Catalog Screen**: Sidebar categories, sub-category filters, product cards with MRP, store prices, stock status badges (In Stock, Low Stock, Out of Stock), and discount badges.
   - **Pickup Bag / Cart**: Strictly blocks adding items when the store is closed, validates item/category-specific coupon codes (`SHAKTI10`, `ATTA50`, etc.), and calculates exact savings and totals.
   - **Orders Screen**: View scheduled pickup orders, display QR/barcode pickup passes, and enforce the 20-minute pre-pickup cancellation rule.
   - **Admin Dashboard**: Login-protected (PIN: `1234`) view to toggle store open/closed status, manage inventory/stock, manage clearance discounts, and create/edit/delete store coupons.

2. **Real-Time Sync**:
   - Connected to the exact same Firebase backend configuration (`rojgarsathi-1dd87`) used by the Android app. Any order placed on the web app immediately reflects in the Android app, and any stock/store/coupon updates from Admin reflect on both platforms instantly.

---

## Local Development Instructions

1. **Navigate to the `web/` directory**:
   ```bash
   cd web
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Free Deployment Instructions

### Option 1: Vercel (Recommended)
1. Push your project to GitHub.
2. Import the repository into [Vercel](https://vercel.com).
3. Set the **Root Directory** to `web`.
4. Click **Deploy**. Vercel will automatically build and deploy your app for free with an HTTPS URL.

### Option 2: Firebase Hosting
1. Install Firebase CLI:
   ```bash
   npm install -g firebase-tools
   ```
   ```bash
   firebase login
   ```
2. Initialize Firebase in the `web/` directory:
   ```bash
   firebase init hosting
   ```
   - Select your existing Firebase project (`rojgarsathi-1dd87`).
   - Set public directory to `dist`.
   - Configure as a single-page app (`rewrites`: `/**` -> `/index.html`).
3. Build and Deploy:
   ```bash
   npm run build
   ```
   ```bash
   firebase deploy
   ```
