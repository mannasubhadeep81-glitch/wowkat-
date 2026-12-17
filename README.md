# WOWKAT — Online Shopping

A responsive mobile-first shopping storefront prototype.

## Current features
- Responsive storefront for mobile and desktop
- Product catalogue with categories and search
- Add-to-cart and quantity controls
- Cart persistence in browser localStorage
- Indian Rupee price display

## Run locally
Open `index.html` in a modern browser, or serve this folder using any static web server.

## Important status
This is the first frontend milestone. Product data is demo data. Cart contents are stored only in the current browser. Customer authentication, a production database, order processing, inventory, shipping, admin tools and payment collection are **not yet connected**. Checkout intentionally does not collect payment details.

## Planned production milestones
1. Connect Supabase: products, categories, profiles, carts and orders.
2. Add secure authentication and role-based access.
3. Add admin product and inventory management.
4. Implement server-side order creation and verified payment integration (Razorpay/UPI).
5. Add order tracking, policies, tests and deployment.

Never put Supabase service-role keys, payment secrets, or private credentials in frontend code. Use server-side functions and environment variables for secrets.
