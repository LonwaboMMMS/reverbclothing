# Reverb Clothing backend foundation

## Implemented in this branch
- D1 schema for products, variants, customers, orders, order items, shareholder permissions and webhook idempotency.
- Starter catalogue and sample inventory migration for the four products already in the frontend prototype.
- Yoco hosted Checkout API session creation in Cloudflare Pages Functions.
- Storefront bag checkout form that sends customer details and product selections to the server, then redirects to Yoco.
- Signed Yoco webhook verification using the raw request body, HMAC-SHA256 and a three-minute replay window.
- Server-side checkout re-fetch and checks for completed status, order reference, amount and ZAR currency before marking an order paid.
- Atomic stock reservation using D1 batch writes and stock triggers; failed payments release the reservation, while expired checkouts remain held for late-payment reconciliation.
- Cloudflare Access JWT verification for administrator and shareholder APIs.
- Separate read-only shareholder dashboard, period filters, sales chart, customer/order metrics, top products, recent paid orders and print-to-PDF export.
- Admin shareholder management page to add, revoke, restore and remove shareholder email access.

## Required Cloudflare setup before testing
1. Create a D1 database named \`reverb-clothing-db\` and bind it to Cloudflare Pages as \`DB\`.
2. Apply the migrations in order:
   - \`migrations/0001_commerce_shareholders.sql\`
   - \`migrations/0002_stock_triggers.sql\`
3. Add these Pages Functions environment variables/secrets:
   - \`YOCO_SECRET_KEY\`: start with a Yoco test secret key. Store as a secret, never a plain variable.
   - \`YOCO_WEBHOOK_SECRET\`: the \`whsec_\` secret from the Yoco Checkout API webhook registration.
   - \`ADMIN_EMAIL\`: exact email address for the Reverb administrator.
   - \`CF_ACCESS_TEAM_DOMAIN\`: Cloudflare Access team domain, e.g. \`your-team.cloudflareaccess.com\`.
   - \`CF_ACCESS_AUD\`: the Access application audience tag.
4. Configure Cloudflare Access applications:
   - Protect \`/admin/*\` and allow only the administrator email. This is important because the existing Workshop is still a prototype and must not be treated as a secure admin system until protected.
   - Protect \`/shareholders/*\` and \`/api/shareholders*\` with an authenticated Access policy. The D1 shareholder allow-list is the final authorization check for reporting data.
   - Ensure \`/api/orders/create\` and \`/api/yoco/webhook\` remain reachable by customers and Yoco respectively; do not put an interactive Access login in front of the webhook.
5. Register the Yoco Checkout API webhook at \`https://YOUR-DOMAIN/api/yoco/webhook\` and subscribe to \`payment.succeeded\`, \`payment.failed\`, and \`checkout.expired\`.
6. Test with Yoco test credentials and test cards. After Yoco verifies the website domain, change \`YOCO_SECRET_KEY\` to the live secret and use the live webhook signing secret.

## What is not yet production-complete
- The existing Workshop product and stock editor still saves to browser localStorage. The D1 catalogue is seeded for checkout testing, but the admin product editor must be migrated to D1 before live stock management.
- The current catalogue migration contains the prototype's sample prices and quantities. Confirm/update them in D1 before taking real orders.
- Shipping charges/address capture, courier integration, order fulfilment controls, customer order history, refunds and abandoned checkout expiry are not implemented yet.
- Add automated tests and run end-to-end Yoco sandbox tests before switching to live credentials.
- The current storefront account login/signup remains a prototype. Shareholder sign-in is handled separately by Cloudflare Access.

## Yoco implementation notes
Yoco's hosted Checkout API keeps card details on Yoco's checkout page. The secret key stays in Pages Functions. The customer redirect is never treated as proof of payment. The webhook signature is checked against the unmodified body and a timestamp tolerance; the checkout is then fetched directly from Yoco and reconciled against the order's amount and currency before sales reporting includes it.
