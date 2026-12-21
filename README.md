# PayPal for Medusa

**Accept PayPal and credit card payments in your Medusa v2 store. Built by an official PayPal Partner.**

[![npm version](https://img.shields.io/npm/v/@easypayment/medusa-payment-paypal?color=blue&label=npm)](https://www.npmjs.com/package/@easypayment/medusa-payment-paypal)
[![npm downloads](https://img.shields.io/npm/dm/@easypayment/medusa-payment-paypal?color=blue&label=downloads)](https://www.npmjs.com/package/@easypayment/medusa-payment-paypal)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](https://github.com/easypaymentplugins/medusa-paypal/blob/main/LICENSE)
[![Medusa v2](https://img.shields.io/badge/Medusa-v2-9b59b6)](https://medusajs.com)
[![PayPal PPCP](https://img.shields.io/badge/PayPal-PPCP-003087)](https://developer.paypal.com)

This is the **backend plugin**. It adds PayPal to your Medusa server and Medusa Admin. The checkout components for your storefront are in the companion package, [@easypayment/medusa-paypal-ui](https://www.npmjs.com/package/@easypayment/medusa-paypal-ui).

![PayPal settings in Medusa Admin](https://cdn.jsdelivr.net/npm/@easypayment/medusa-payment-paypal@1.4.0/docs/admin-settings.png)

## ✨ What you get

- 🔵 **PayPal Buttons**: one-click PayPal checkout for your customers
- 💳 **Card payments**: secure credit and debit card fields, hosted by PayPal (PCI compliant)
- 🔧 **Admin dashboard**: connect your PayPal account and manage everything from Medusa Admin
- 🌍 **Test and Live modes**: try everything safely in Sandbox before going live
- 💰 **Capture or authorize**: charge at checkout, or authorize first and capture from the order later
- 🔐 **3D Secure**: extra card security, configurable in one click
- ↩️ **Full and partial refunds**: straight from the order in Medusa Admin
- 🔄 **Reliable by design**: payments are verified with PayPal at every step. Webhooks, retries and safety nets are handled for you

## ✅ Requirements

- Medusa **v2.12+**
- Node.js **20+**
- PostgreSQL

## 🚀 Installation

In your Medusa backend folder, run:

```bash
npm install @easypayment/medusa-payment-paypal
```

## 🧩 Setup in 5 steps

### 1. Add the plugin to `medusa-config.ts`

Add the `plugins` entry and the two payment providers:

```ts
import { loadEnv, defineConfig } from "@medusajs/framework/utils"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

export default defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    },
  },

  plugins: [
    {
      resolve: "@easypayment/medusa-payment-paypal",
      options: {},
    },
  ],

  modules: [
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            // PayPal Buttons
            resolve: "@easypayment/medusa-payment-paypal/providers/paypal",
            id: "paypal",
            options: {},
            dependencies: ["paypal_onboarding"],
          },
          {
            // Card payments
            resolve: "@easypayment/medusa-payment-paypal/providers/paypal_card",
            id: "paypal_card",
            options: {},
            dependencies: ["paypal_onboarding"],
          },
        ],
      },
    },
  ],
})
```

### 2. Run database migrations

```bash
npx medusa db:migrate
```

### 3. Connect your PayPal account

1. Start your Medusa server.
2. Open **Medusa Admin → Settings → PayPal → PayPal Connection**.
3. Choose **Sandbox** (testing) or **Live** (real payments).
4. Click **Connect to PayPal** and follow the steps in the PayPal window.

Your credentials are saved automatically, and webhooks are registered for you.

> 💡 Prefer manual setup? Click **Click here to insert credentials manually** and paste your Client ID and Secret from [developer.paypal.com](https://developer.paypal.com/dashboard/).

### 4. Turn PayPal on in your region

Go to **Medusa Admin → Settings → Regions → your region** and enable:

- `pp_paypal_paypal`: PayPal Buttons
- `pp_paypal_card_paypal_card`: Card payments

### 5. Add PayPal to your storefront

The checkout UI is a separate package. Install it in your **storefront** project, then make four small edits in one file:

```bash
npm install @easypayment/medusa-paypal-ui
```

📦 **[@easypayment/medusa-paypal-ui](https://www.npmjs.com/package/@easypayment/medusa-paypal-ui)**: the four edits, languages and all options.

## 🎨 Customize

Everything is managed in **Medusa Admin → Settings → PayPal**. Changes apply right away, with no restart.

- **PayPal Settings**: turn PayPal on or off, checkout title, button color, shape, width, height and label
- **Advanced Card Payments**: turn card payments on or off, checkout title, 3D Secure mode
- **Additional Settings**: payment action (capture or authorize), brand name shown at PayPal, landing page, instant payments, item details, shipping address, invoice prefix, card statement name

## 🔐 Going live

Set these two environment variables on your server before taking real payments:

- `PAYPAL_ENCRYPTION_KEY`: any long random text. Your PayPal credentials are then stored encrypted in the database. Keep the key safe: if it is lost, reconnect PayPal.
- `MEDUSA_BACKEND_URL`: your backend's public address, for example `https://api.mystore.com`, so PayPal can reach your store with payment notifications.

Then switch the environment to **Live** in **Settings → PayPal → PayPal Connection** and connect your live PayPal account.

## 🧰 Advanced options

Everything works without these. They are for developers who need to tune the plugin.

<details>
<summary><b>Environment variables</b></summary>

<br>

- `STOREFRONT_URL` (or `STORE_URL`): Storefront address used for PayPal return and cancel pages. Can also be set in Admin. Default: Request origin, if listed in `STORE_CORS`.
- `PAYPAL_ENCRYPTION_STRICT`: `true` refuses to save credentials unencrypted. Default: `false`.
- `PAYPAL_ADMIN_ORIGIN`: Restricts the onboarding popup to your admin URL. Default: First `ADMIN_CORS` entry.
- `PAYPAL_SEND_SHIPPING_ADDRESS`: The shipping address the buyer entered at checkout is sent on PayPal orders (`SET_PROVIDED_ADDRESS`), which PayPal Seller Protection needs. Set `false` to let buyers pick an address in PayPal instead. Also an admin setting. Default: `true`.
- `PAYPAL_CURRENCY`: Fallback currency, used only when a cart has no currency of its own. PayPal otherwise charges in each cart's currency, so stores with several regions and currencies work out of the box. Default: `EUR`.
- `PAYPAL_RESTRICT_CURRENCY`: `true` limits PayPal to the single `PAYPAL_CURRENCY`; carts in any other currency are rejected. Default: `false`.
- `PAYPAL_HTTP_TIMEOUT_MS`: Timeout for calls to PayPal. Default: `30000`.
- `PAYPAL_SETTINGS_CACHE_MS`: In-process cache for plugin settings reads. `0` disables it. Default: `15000`.
- `PAYPAL_WEBHOOK_COMPLETE_CART`: Safety net that finishes an order when the payment succeeded but the buyer's browser closed. `false` disables it. Default: `true`.
- `PAYPAL_WEBHOOK_REPLAY_WINDOW_MINUTES`: Rejects webhook deliveries older than this. Default: `60`.
- `PAYPAL_WEBHOOK_STALE_PROCESSING_MS`: When the retry job picks up interrupted webhook events again. Default: `300000`.
- `PAYPAL_WEBHOOK_ID_LIVE` / `PAYPAL_WEBHOOK_ID_SANDBOX`: Manual webhook ID override. Default: Automatic.
- `PAYPAL_RATE_LIMIT_MAX` / `PAYPAL_RATE_LIMIT_WINDOW_MS`: Optional request limit for the public checkout routes. Default: Off / `60000`.
- `PAYPAL_WEBHOOK_RATE_LIMIT_MAX` / `PAYPAL_WEBHOOK_RATE_LIMIT_WINDOW_MS`: Optional request limit for the webhook endpoint, separate from the one above. Default: Off / `60000`.
- `PAYPAL_ALERT_WEBHOOK_URLS`: Comma-separated URLs that receive operational alerts, including dead-lettered webhook events. Default: Unset.
- `PAYPAL_REQUEST_LOG`: `1` or `true` forces the request/response log on, regardless of the admin toggle. Default: Off.
- `PAYPAL_LOG_DIR`: Directory for the `paypal-requests-YYYY-MM-DD.log` file written when logging is on. Keep it outside the folders `medusa develop` watches, or every logged request restarts the dev server. Default: `.medusa/paypal-logs` in the project.
- `PAYPAL_PARTNER_SERVICE_URL`: Overrides the partner onboarding service used by the connect flow. Default: Built-in.
- `PAYPAL_SELLER_NONCE`: Only change this if you also run your own `PAYPAL_PARTNER_SERVICE_URL`. It must match the nonce that service puts in its onboarding links. Default: Partner service nonce.
- `PAYPAL_PARTNER_MERCHANT_ID_SANDBOX` / `PAYPAL_PARTNER_MERCHANT_ID_LIVE`: Overrides the partner merchant IDs used for onboarding. Default: Built-in.

</details>

### Declined cards

When PayPal declines a capture, `/store/paypal/capture-order` responds `402` with a buyer-friendly `message` and a structured `decline` object:

```ts
{ code, message, retryable, avs_code?, cvv_code? }
```

Storefronts can use it to show a message such as "insufficient funds, try another card" and to decide whether to offer a retry.

### Monitoring

- Operational counters live in the `paypal_metric` table.
- Every webhook is recorded in `paypal_webhook_event` and retried automatically. Events that exhaust their retries are dead-lettered and pushed to `PAYPAL_ALERT_WEBHOOK_URLS`.
- Audit events are logged as JSON lines tagged `"log":"paypal_audit"`, with secrets redacted.

### Integration log for PayPal review

Turn on **Settings → PayPal → Additional Settings → Request/response logging** (off by default) to append every PayPal API call, and every plugin API request and response, to `.medusa/paypal-logs/paypal-requests-YYYY-MM-DD.log`.

- Credentials are redacted. The `PayPal-Partner-Attribution-Id` (BN code) is kept, so the file is safe to hand to PayPal's go-live review.
- Download it from the same settings page with **Download log**, or at `GET /admin/paypal/logs?download=1`.
- Turn logging off again once the review is complete.

## 💬 Support

- 🐛 **Found a bug, or have a question or feature request?** [Open an issue](https://github.com/easypaymentplugins/medusa-paypal/issues)
- 🛒 **Storefront UI package:** [@easypayment/medusa-paypal-ui](https://www.npmjs.com/package/@easypayment/medusa-paypal-ui)
- 📝 **Release notes:** see [CHANGELOG.md](https://github.com/easypaymentplugins/medusa-paypal/blob/main/CHANGELOG.md)

## 📄 License

[MIT](https://github.com/easypaymentplugins/medusa-paypal/blob/main/LICENSE) © Easy Payment
