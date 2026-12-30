# WOWKAT — Online Shopping

Responsive, mobile-first shopping storefront with Supabase-backed customer, seller and admin workflows.

## Implemented
- Responsive storefront with product search, category filters and product cards.
- Supabase product catalogue for approved/active products; demo catalogue is shown when the database catalogue is unavailable.
- Product images from HTTP(S) image URLs, with database text escaped before HTML rendering.
- Cart quantity controls and browser localStorage persistence.
- Customer email/password sign-up and sign-in through Supabase Auth.
- Secure checkout RPC with server-side stock checks and order creation.
- Seller application, admin approval, seller product submission and product moderation.
- Seller order status updates, return visibility, wallet balance and withdrawal requests.
- Admin queues for seller applications, products, returns and withdrawals.

## Run locally

Requires Node.js 20 or newer.

```bash
npm start
```

Open http://127.0.0.1:4173 in a browser.

Run checks:

```bash
npm run check
npm test
npm run build
```

## Remaining before public launch
- Payment gateway is not integrated. Checkout creates an order with payment pending; no payment is collected.
- Admin "Mark paid" is a manual status action only. It does not transfer money.
- Customer order history, customer return-request UI, shipment tracking and support workflows still need completion.
- Admin order-management actions and a full refund/restock process are not implemented.
- Mobile browser and Android device end-to-end tests are still required.
- Verify Supabase RLS, payout-data access and all privileged RPC functions before production.
- Configure production domain, email templates, delivery rules, support contact and operational policies.

## Security
Never put database service-role keys, Firebase Admin credentials, Razorpay secrets or other private credentials in frontend code. The browser uses only the Supabase publishable key. Production payments must be verified server-side before an order is marked paid.
