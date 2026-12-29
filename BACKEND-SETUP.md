# Reverb Clothing backend foundation

## Included
- D1 commerce schema for products, variants, customers, orders, order items, shareholder permissions and webhook idempotency.
- Yoco hosted Checkout API session creation on the server.
- Signed Yoco webhook verification with replay protection and server-side checkout re-fetch before an order is marked paid.
- Cloudflare Access JWT verification for admin and shareholder APIs.
- Separate read-only shareholder reporting page and administrator access-management page.
- Shareholder metrics are derived only from orders whose payment status is paid.

## Required Cloudflare setup
1. Create a D1 database named \`reverb-clothing-db\` and bind it to Pages as \`DB\`.
2. Apply \`migrations/0001_commerce_shareholders.sql\` to that database.
3. Add Pages Functions environment variables:
   - \`YOCO_SECRET_KEY\` (Yoco test key initially; never commit it)
   - \`YOCO_WEBHOOK_SECRET\` (the \`whsec_\` secret generated when registering the Checkout API webhook)
   - \`ADMIN_EMAIL\` (the exact administrator email)
   - \`CF_ACCESS_TEAM_DOMAIN\` (for example, \`your-team.cloudflareaccess.com\`)
   - \`CF_ACCESS_AUD\` (the Access application audience tag)
4. Configure Cloudflare Access applications for \`/admin/shareholders.html\`, \`/shareholders/*\`, and the relevant API paths. Use email OTP or an identity provider. Do not expose these paths without Access.
5. The admin Access policy should allow the administrator email. The shareholder Access policy may allow invited emails, but D1 membership remains the final authorization check in the API.
6. Register the Yoco Checkout API webhook to \`https://YOUR-DOMAIN/api/yoco/webhook\` and subscribe to \`payment.succeeded\`, \`payment.failed\`, and \`checkout.expired\`.
7. Start with Yoco test credentials and test cards. After Yoco verifies the website domain, switch the Pages secret to the live key and register/use the live webhook secret.

## Important integration work still required
- Connect the existing storefront product catalogue and admin inventory editor to D1. The migration seeds the four prototype products and their current sample stock so checkout can be tested; localStorage edits are not yet the source of truth.
- Connect the bag checkout UI to \`POST /api/orders/create\` with customer details and item selections. The endpoint accepts \`{customer:{fullName,email,phone},items:[{productId,colour,size,quantity}]}\`.
- Add order fulfilment, shipping, refunds, abandoned-checkout stock release and customer order history.
- Add automated tests and verify the webhook event subscription in Yoco's test environment before accepting live orders.

## Yoco notes
The integration uses Yoco's hosted Checkout API. The browser receives only the hosted redirect URL; the secret key stays in Pages Functions. The webhook signature is validated using the raw body, a 3-minute timestamp tolerance and HMAC-SHA256. A successful webhook is not trusted by itself: the function fetches the checkout from Yoco and checks its completed status, order reference, amount and currency before marking the order paid.
