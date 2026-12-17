# WOWKAT — Online Shopping

A responsive, mobile-first shopping storefront prototype.

## Available now
- Responsive storefront for mobile and desktop
- Demo product catalogue with category filters and search
- Add-to-cart, quantity controls and browser localStorage persistence
- Indian Rupee price display
- Graceful recovery from malformed or outdated cart data
- Dependency-free local HTTP server

## Run locally

Requires Node.js 20 or newer.

```bash
npm start
```

Open http://127.0.0.1:4173 in a browser. No npm install is required.

Run checks:

```bash
npm run check
npm test
```

## Production status — not yet connected

This is still a storefront prototype. Product data is demo data. Customer authentication, production database, seller/admin workflows, inventory, shipping, order processing and payment collection are not connected. Checkout intentionally does not collect payment details.

The uploaded backend archive contains reusable core utilities and architecture documentation, but its handler modules are empty and payment/order internals contain unimplemented stubs. Its Firestore architecture is not wired into this storefront; the earlier Supabase plan is also not connected. Do not treat either database or payment system as live.

## Security

Never put database service-role keys, Firebase Admin credentials, Razorpay secrets or other private credentials in frontend code. Production payments must be verified server-side before an order is marked paid.
