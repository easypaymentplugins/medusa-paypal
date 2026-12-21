# Changelog

All notable changes to `@easypayment/medusa-payment-paypal` are documented here.

## 1.4.0 — 2026-12-21

Version aligned with `@easypayment/medusa-paypal-ui` 1.4.0, which adds a
one-component setup, languages and translations, and fixes two problems in the
card form. No changes to the server code. The README is shorter, with the
storefront setup reduced to four small edits.

This version was checked end to end on a Medusa 2.15 store against the PayPal
sandbox before release: card checkout with capture, partial refund, authorize
followed by two partial captures, a cancelled order that voids the
authorization, and the admin PayPal settings pages.

## 1.3.18 — 2026-12-11

Maintenance release. No code changes from 1.3.17.

This version was checked end to end on a Medusa 2.15 store against the PayPal
sandbox before release: card checkout with capture, partial refund, card
checkout with authorize followed by two partial captures, and a cancelled order
that voids the authorization. The admin PayPal settings pages were also
checked.

## 1.3.17 — 2026-12-03

Fixes reported in
[issue #2](https://github.com/easypaymentplugins/medusa-paypal/issues/2).

- **Medusa 2.23:** the server starts again. The plugin's request-logger
  routes used the Express 4 wildcard `/:path*`, which Medusa 2.23 (Express 5)
  can't register, so boot failed with `Missing text before "splat0"
  wildcard`. They now use `/*`, which works on every supported Medusa
  version.
- **Webhooks:** status updates that don't change the attempt count (marking
  an event processed, ignored or dead-lettered) are saved again. They sent
  `attempt_count: undefined`, which the database layer rejects, and the error
  was swallowed. A correctly handled event stayed `processing`, was processed
  again by the retry job up to 6 times, and then raised a false dead-letter
  alert every 10 minutes. Failed status writes are now logged.
- **Webhooks:** a status-only update no longer clears the event's
  `resource_id`.
- **Webhooks:** a repeated `event_id` is recognised as a duplicate whatever
  the database error says. On Medusa 2.23 the error wording changed, so the
  webhook answered 500 and PayPal kept retrying an event the store already
  had. It now answers `{ ok: true, duplicate: true }`.

## 1.3.16 — 2026-12-03

Security release. Every installation should upgrade. Thanks to Marek Skiba
for the responsible report.

- **Security: payments are always verified with PayPal.** Data a storefront
  sends when it creates a payment session is no longer stored with the
  session. Before, it was stored, and the plugin could treat a session as paid
  without checking PayPal. Authorization now always fetches the PayPal order
  and checks that it belongs to the session's cart and matches the session's
  amount and currency. A PayPal order created for another cart, or for a
  different total, is refused.
- **Security: the onboarding return only accepts onboarding your admin
  started.** Each onboarding link now carries a single-use `state` that
  expires after 2 hours. The public return URL saves seller credentials only
  when that state matches, and takes the environment from the stored
  attempt instead of the URL. Before, a request to the return URL could
  replace the store's PayPal credentials.
- **Security:** the admin PayPal connection page no longer exchanges
  credentials passed to it in a browser message. It only refreshes its
  status when the onboarding popup reports back.
- If PayPal can't be reached when a cart is completed, checkout now fails and
  the buyer can retry. It no longer falls back to the session's stored state.
- The card-brand restriction (Advanced Card Payments → disabled cards) now
  reads the brand from the PayPal order.
- After upgrading, an onboarding popup that was opened before the upgrade
  won't save credentials. Generate a new link from Settings → PayPal.

## 1.3.15 — 2026-11-30

Fixes reported in
[issue #1](https://github.com/easypaymentplugins/medusa-paypal/issues/1).

- **Multi-currency stores:** PayPal now works for carts in any currency
  PayPal supports. The configured currency (`PAYPAL_CURRENCY`, default `EUR`)
  is used only as a fallback when a cart has no currency, instead of
  rejecting every non-EUR cart with "PayPal is configured for "EUR", but the
  store cart uses …". A default currency is no longer saved to settings on
  first boot, and the `EUR` that earlier versions saved is treated as a
  fallback too, so existing installs are fixed without a migration. To keep
  PayPal limited to one currency, set `PAYPAL_RESTRICT_CURRENCY=true`.
- **Webhooks:** the automatically registered webhook id is now found during
  signature verification (it was read from the wrong level of the stored
  settings, so every delivery failed with "webhook ID not configured" unless
  `PAYPAL_WEBHOOK_ID_*` was set).
- **Webhooks:** registration no longer sends the invalid event names
  `CHECKOUT.ORDER.CANCELLED` and `PAYMENT.AUTHORIZATION.DENIED`, which made
  PayPal reject the whole registration with `VALIDATION_ERROR`.
- **Webhooks:** the `paypal-cert-url` check accepts any https URL on
  `paypal.com` or its subdomains (PayPal sends `api.paypal.com` and
  `api.sandbox.paypal.com`), instead of a fixed list that rejected genuine
  deliveries.
- **Webhooks:** signature verification accepts PayPal's `SUCCESS` status.
  It used to expect `VERIFIED`, so every correctly signed delivery was
  rejected with 401.

## 1.3.14 — 2026-11-30

Version bump only. No code changes.

## 1.3.13 — 2026-11-26

README only. No code changes.

- Reformatted the README so it displays correctly on the Medusa integrations
  page as well as npm: tables are now lists, collapsible sections are now
  regular headings, and links to the changelog and license are absolute.

## 1.3.12 — 2026-11-26

Code formatting only. No functional changes.

## 1.3.11 — 2026-11-23

Code formatting only. No functional changes.

## 1.3.10 — 2026-11-18

Found by running the plugin end to end in a store (onboarding, wallet and card
checkout with Capture and Authorize).

### Fixed

- **Request logging no longer restarts the dev server and logs the admin
  out.** The log was written to `logs/` inside the project. `medusa develop`
  restarts the server whenever a file changes there, so with logging on every
  logged request restarted it, and because admin sessions are kept in memory
  (without Redis) each restart ended the admin's session: the PayPal pages
  then failed with `{"message":"Unauthorized"}` moments after logging in. The
  default folder is now `.medusa/paypal-logs` in the project, which that
  watcher ignores and which Medusa projects already keep out of git. It is
  resolved from the project root when the built server runs from
  `.medusa/server`, so logs also survive rebuilds. `PAYPAL_LOG_DIR` still
  overrides it; existing files in `logs/` are left where they are.
- **Seller status is read with the seller's own credentials again.** 1.3.9
  asked the partner service to read it with the partner account's credentials
  first. Onboarding is `integration_type: FIRST_PARTY`, and for a first-party
  integration PayPal only accepts this call from the seller: with the
  partner's token it answers `401 AUTHORIZATION_ERROR` ("If it's a first party
  integration this request shouldn't come with the partner scope"). The
  attempt could never succeed, added a failed request to every status check,
  and is removed, together with `PAYPAL_PARTNER_STATUS_URL`. The checks and
  merchant warnings added in 1.3.9 are unchanged. The status is read for the
  active environment only.
- **One seller status call per onboarding instead of five.** The Connection
  page and the onboarding exchange each asked PayPal for the seller's status,
  some of them at the same moment. Requests that arrive together now share one
  call, and the answer is reused for five minutes (until the credentials
  change or a refresh is asked for).
- **`brand_name` and `soft_descriptor` no longer say "PayPal".** The Additional
  Settings form pre-filled "PayPal" for Brand Name and Credit Card Statement
  Name, so stores that saved the form sent PayPal's name as their own. Both
  fields now start empty, and a stored "PayPal" is treated as unset: the brand
  name falls back to the store's name and no statement descriptor is sent.
- **Readable errors on the PayPal Connection page.** A failed call showed the
  raw response body. An expired session now reads "Your admin session has
  expired. Reload this page and log in again.", and a failed Disconnect keeps
  showing the connected account instead of switching to the "not connected"
  view although nothing was disconnected.
- **Request log entries no longer repeat the query string** (for example
  `/store/paypal/config?cart_id=…?cart_id=…`).

## 1.3.9 — 2026-11-17

Changes requested by PayPal's partner integration review of 2026-11-17.

### Changed

- **Seller status is read with the partner's credentials.** The seller
  onboarding status
  (`GET /v1/customer/partners/{partner-id}/merchant-integrations/{merchant-id}`)
  is now requested through the partner service, which calls PayPal with the
  partner account's credentials. If the partner service cannot be reached, or
  PayPal refuses the partner token for a seller, the plugin falls back to the
  seller's own credentials as before. `PAYPAL_PARTNER_STATUS_URL` overrides the
  endpoint; it is derived automatically from `PAYPAL_PARTNER_SERVICE_URL`.
- **Create Order: `landing_page` is `LOGIN`.** The admin "Landing Page" setting
  defaulted to "No Preference", so stores that saved the Additional Settings
  form sent `NO_PREFERENCE`. That option is removed and a stored
  "no_preference" is sent as `LOGIN`. The "Billing" option is now "Guest
  checkout (card form)" and sends `GUEST_CHECKOUT`, the value
  `experience_context` accepts (`BILLING` belonged to the deprecated
  `application_context`).
- **Create Order: the checkout shipping address is sent by default** with
  `shipping_preference: SET_PROVIDED_ADDRESS`, so PayPal shows the address the
  buyer entered in the storefront. Card orders carry the address too. This was
  opt-in; turn it off with the new "Send Shipping Address" setting or
  `PAYPAL_SEND_SHIPPING_ADDRESS=false`. Carts without a complete address (for
  example digital goods) send none. If PayPal rejects the address, the order
  is created without it rather than failing the checkout, and a stored order
  is replaced when the buyer changes the address.
- **Create Order: `custom_id` is no longer sent at the top level of the
  request.** It stays on the purchase unit, which is where PayPal reads it.

### Added

- **Account warnings in the admin.** The PayPal Connection page now checks the
  seller's status and tells the merchant when their PayPal email is not
  confirmed (`primary_email_confirmed`), when the account cannot receive
  payments (`payments_receivable`), when PayPal payments are not enabled
  (`PPCP_STANDARD` not `SUBSCRIBED` or `PAY_WITH_PAYPAL` not `ACTIVE`), and
  when Advanced Card payments are not enabled (`PPCP_CUSTOM` not `SUBSCRIBED`
  or `CUSTOM_CARD_PROCESSING` not `ACTIVE`), with wording that follows the
  vetting status. The card warning also shows on the Advanced Card Payments
  page. New route: `GET /admin/paypal/merchant-status`.

### Fixed

- **The app access token is no longer minted twice while connecting.** Saving
  the same credentials again (to add the seller's email once it was known)
  discarded the cached token, so a second `/v1/oauth2/token` call followed
  within seconds. The token is now kept until it expires unless the
  credentials actually change. Saving credentials manually no longer mints a
  separate, uncached token for the profile lookup either.
- **Onboarding no longer makes a status call that always failed.** The seller
  status was first requested with the token from the authorization-code
  exchange, which PayPal answers with `401 AUTHORIZATION_ERROR`.

## 1.3.8 — 2026-11-17

### Changed

- **README rewritten for faster setup.** Added a contents list, a "Customize"
  table that matches the admin tabs, a "Going live" table, and split the
  advanced material into collapsible sections (environment variables, declined
  cards, monitoring, integration log). The connect step now names the admin
  page and the manual-credentials link as they appear in Medusa Admin, and
  `STORE_URL` is documented as an alias of `STOREFRONT_URL`.
- No runtime changes.

### Fixed

- **README:** removed the "Start a discussion" link, which returned 404, and
  replaced emoji that render as plain glyphs or break heading anchors on npm
  and GitHub.
- **package.json:** `repository.url` is now in the normalized `git+https://`
  form, so `npm publish` no longer auto-corrects it with a warning.
- **Formatting:** `src/api/admin/paypal/logs/route.ts` now passes
  `prettier --check`.

## 1.3.7 — 2026-11-16

### Fixed

- **Every request to PayPal now carries the BN code.** The
  `PayPal-Partner-Attribution-Id` header was added by each call site, and five
  did not: the order lookups in the storefront create-order and capture-order
  routes, webhook signature verification, and the order `GET` and `PATCH` in
  the invoice subscriber. Those calls went out unattributed. The header is now
  enforced in the shared `paypalFetch` helper for all PayPal hosts, so a call
  site can no longer omit it. Non-PayPal hosts (the partner onboarding service,
  alert webhooks) are unaffected.
- **Request log no longer hides authorization details.** The log redacted any
  JSON key containing "authorization", which also blanked PayPal's
  `payments.authorizations` block (authorization id, status, amount, expiry) in
  authorize and order-details responses. Credentials such as `authorization`
  and `authorization_code` are still redacted.

### Security

- **Request log now redacts the JS SDK `client_token`.** It embeds a live
  PayPal access token and was written to the log file in full.

## 1.3.6 — 2026-11-16

### Fixed

- **"Connect to PayPal" redirected the whole admin to PayPal instead of opening
  the popup.** This happened after leaving the PayPal Connection page and
  coming back in the same admin session. The page removed and re-added
  PayPal's `partner.js` on every visit; running it a second time reset
  PayPal's mini-browser to an empty placeholder, and the script that provides
  the real one was never loaded again, so the connect button was left a plain
  link. `partner.js` now runs once per working mini-browser, a broken or
  half-finished load is restarted from a clean slate, and the button is only
  shown once PayPal's click handler is actually bound to it (previously it
  could appear before the popup code had finished loading). As a safety net, a
  click on an unbound button is stopped and rebound rather than followed.

## 1.3.5 — 2026-11-16

### Fixed

- **Upgraded installs now onboard through the current partner service.** The
  partner service URL was only written to `onboarding_config` when the field
  was empty, so stores set up on an earlier version kept sending onboarding
  link requests to the previous service
  (`.../ppcp-seller-onboarding/...`) instead of
  `.../medusa-seller-onboarding/...`. For the same reason, setting
  `PAYPAL_PARTNER_SERVICE_URL` after the first run had no effect. The stored
  URL now follows the configured one on the next settings-defaults pass.
- **Stored BN code is now refreshed on upgraded installs.** Stores set up before
  the switch to `MBJ_Medusa_SI` kept the previous code
  (`MBJTechnolabs_SI_SPB`) in `onboarding_config.bn_code`, because the settings
  defaults only filled the field when it was empty. PayPal API calls already
  sent the new code; the stale value only showed in the stored settings and
  the `/admin/paypal/settings` response. It is now replaced on the next
  settings-defaults pass.

## 1.3.4 — 2026-11-13

### Changed

- No code changes. Version aligned with `@easypayment/medusa-paypal-ui` 1.3.4,
  which refreshes the storefront unsupported-currency notice.

## 1.3.3 — 2026-11-05

### Fixed
- **PayPal orders no longer drop `return_url` and `cancel_url` when no storefront
  URL is configured.** With neither the admin setting nor `STOREFRONT_URL` set,
  `/store/paypal/create-order` silently omitted both. It now falls back to the
  request's `Origin`, only when that exactly matches a `STORE_CORS` entry
  (wildcard and regex entries don't count), so a forged header can't choose the
  redirect target. Set `STOREFRONT_URL` when `STORE_CORS` can't list your
  storefront exactly.
- **PayPal onboarding fails on new installs.** Since 1.1.0 the seller nonce
  defaulted to a random value, but the hosted partner service mints every
  onboarding link with its own fixed nonce (the link request never sends one).
  The final `authorization_code` exchange therefore sent a mismatched PKCE
  `code_verifier` and PayPal rejected it, so the seller was never connected.
  Only installs whose settings predate 1.1.0 kept working. The default is the
  partner service's nonce again, and a stored random nonce is replaced on the
  next settings read. `PAYPAL_SELLER_NONCE` should now only be set alongside a
  custom `PAYPAL_PARTNER_SERVICE_URL`.

## 1.3.2 — 2026-10-07

### Changed
- **Create-order no longer uses PayPal's deprecated `application_context`.**
  Wallet orders send `payment_source.paypal.experience_context` (brand_name =
  merchant name, falling back to the store's own name; `landing_page: LOGIN`;
  `user_action: PAY_NOW`; return/cancel URLs; shipping preference), and card
  orders carry the 3DS redirect URLs in
  `payment_source.card.experience_context`. Per PayPal partner integration
  review (2026-10-06).

## 1.3.1 — 2026-10-06

_(Published as 1.3.1: the 1.3.0 version number was burned by an interrupted npm publish and can't be reused.)_

### Fixed
- **A missing or zero refund amount can no longer trigger a full refund.** A
  PayPal refund request with an empty body refunds the FULL remaining capture;
  previously a nullish/zero/NaN amount fell through to exactly that. Refunds
  now require an explicit positive amount (shared validation in the base
  provider) and always send it — the unbounded-refund path is unreachable.
- **Webhook events are no longer silently dropped when the session-scan
  fallback hits its page limit.** Events whose session may lie beyond the scan
  window (and events whose lookup failed on infrastructure errors) are now
  retried on the normal backoff schedule and eventually dead-lettered —
  observable instead of lost.
- The "capture persisted?" CRITICAL log check inspected only top-level keys
  and never fired for the nested `{ paypal: { capture_id } }` shape every
  caller uses; it now checks inside the envelope.
- Card refunds now send the merchant's refund reason as `note_to_payer` and
  record it in session/audit data, matching the wallet provider (the two
  implementations had drifted).

### Added
- **Structured card-decline responses.** When PayPal declines a capture,
  `/store/paypal/capture-order` now answers `402` with a buyer-friendly
  `message` and a `decline` object — `{ code, message, retryable, avs_code?,
  cvv_code? }` mapped from PayPal processor response codes and issue names —
  instead of a generic 500, so storefronts can say "insufficient funds, try
  another card" and decide whether to offer a retry.
- **Opt-in shipping address on PayPal orders** (`PAYPAL_SEND_SHIPPING_ADDRESS`
  env var or the `sendShippingAddress` additional setting): sends the cart's
  shipping address with `SET_PROVIDED_ADDRESS`, improving PayPal Seller
  Protection eligibility. Fetched in a separate query so the totals
  computation is untouched.
- **Dead-letter alerts.** Webhook events that exhaust their retries (or fail
  non-retryably) now push an alert to `PAYPAL_ALERT_WEBHOOK_URLS` — the alert
  mechanism existed but nothing called it.
- **Settings cache** (`PAYPAL_SETTINGS_CACHE_MS`, default 15s, `0` disables):
  plugin settings were read from the DB several times per request; both the
  module service and the credential resolver now share a short-TTL cache,
  invalidated immediately on an admin save.
- **Client-token caching.** The unauthenticated `/store/paypal/config` route
  minted a fresh browser client token (an outbound PayPal call) on every hit;
  tokens are now cached until shortly before PayPal's stated expiry with
  single-flight refresh, and the cache is cleared on credential/environment
  changes. The config route is also covered by the opt-in rate limiter now.

### Changed
- **PayPal partner attribution (BN) code changed to `MBJ_Medusa_SI`** — the
  Medusa-platform code PayPal assigned (2026-10-06), sent on every REST call
  as `PayPal-Partner-Attribution-Id` (previously `MBJTechnolabs_SI_SPB`).
- Transient-failure retries (bounded, jittered, idempotent via
  `PayPal-Request-Id`) now also cover the storefront capture route, void /
  cancel, authorize-on-approve, and order lookups — previously only provider
  captures and refunds retried. Plain network failures (`fetch failed`,
  `ECONNRESET`, DNS) are now classified retryable; an open circuit breaker is
  no longer retried (the breaker stays open longer than any retry window);
  and the discarded body of a retried 5xx response is drained so its socket
  returns to the pool.
- The webhook-event model now declares the indexes its migrations created
  (transmission-id dedup, retry sweep, event type), so `db:generate` diffs
  stay clean.
- The PayPal partner attribution (BN) code is defined once and the admin
  payment-sessions route reuses the central provider-id constants; removed a
  dead currency helper.

### Dev
- ESLint (typescript-eslint) added and clean; lint + format checks run in CI.
- 27 new tests (182 total): refund-amount validation on both providers,
  decline-code mapping, settings cache, webhook scan-limit retry behavior,
  and the new fetch retry/circuit-breaker classification.
- `package.json` `files` no longer lists a `scripts` folder that doesn't
  exist inside the package.

## 1.2.8 — 2026-09-28

### Changed
- `isPayPalProviderId` is now a type guard and the `PayPalProviderId` type is
  exported (aligned with `@easypayment/medusa-paypal-ui` 1.2.8). No runtime
  behavior changes.

## 1.2.7 — 2026-09-23

### Changed
- Code formatting only, no behavior changes. Version aligned with
  `@easypayment/medusa-paypal-ui` 1.2.7 — both packages now share the same
  version number.

## 1.2.6 — 2026-09-21

### Changed
- Maintenance release, no code changes. Published alongside
  `@easypayment/medusa-paypal-ui` 1.2.3 (formatting-only).

## 1.2.5 — 2026-09-14

### Fixed
- **Partial captures after the first one were never sent to PayPal.** Both
  providers' `capturePayment` short-circuited whenever the session already
  carried a `capture_id` — which is always the case after a first partial
  capture — and reported success without calling PayPal. Medusa then showed
  the full amount as captured while PayPal had only taken the first slice
  (reproduced: 20 + 30 on a 50 EUR authorization → Medusa 50 captured, PayPal
  20). Capture decisions are now driven by what PayPal actually holds for the
  order, reconciled against Medusa's own capture ledger: the remaining amount
  is captured, a request above what remains is refused (not silently
  clamped), a fully-captured order is an idempotent success, and funds that
  are still PENDING are never booked as captured. Money PayPal holds that
  Medusa has not booked — a capture whose Medusa write failed and is being
  retried with a fresh capture row (fresh `PayPal-Request-Id`), or a
  storefront capture the session never recorded — is treated as the capture
  being booked instead of being taken from the buyer a second time. The
  capture that exhausts the session amount now closes the authorization
  (`final_capture`). The logic lives once in the shared base provider instead
  of two diverging copies.

  > **Upgrade note:** if you used partial captures on 1.2.4 or earlier, Medusa
  > may show more captured than PayPal actually took. Check PayPal for
  > authorizations still in `PARTIALLY_CAPTURED` state and capture the
  > remainder from the PayPal dashboard; the plugin cannot repair those
  > retroactively because Medusa already considers them fully captured.
- **Line items sent to PayPal no longer include a bogus "Line Item Amount
  Offset" or a fabricated `shipping_discount`.** Medusa v2's `cart.subtotal`
  includes shipping and `shipping_total` includes the tax on shipping (which
  `tax_total` also carries), so with **Send Item Details** on every cart with
  a shipping charge got an offset item worth the shipping fee plus a fake
  discount to make the totals balance. The breakdown now uses `item_subtotal`,
  the pre-tax `shipping_subtotal` and `discount_subtotal` — the figures
  Medusa's own total is built from — so `item_total + shipping + tax_total −
  discount` equals the order total exactly (verified with tax, promotion and
  shipping combined). The previous drift reconciliation is kept as a safety
  net.
- **`POST /store/paypal-complete` no longer claims "Payment was processed"
  for a payment that was never approved.** When the provider rejects the
  session (buyer never approved, capture declined) the route now answers
  `402` with the real reason and `payment_authorized: false`, so a storefront
  does not tell the buyer "do not pay again" for money that was never taken.
  Transient errors keep the retryable 5xx. The check uses
  `MedusaError.isMedusaError` rather than `instanceof`, which is false across
  the payment-module boundary.
- `POST /store/payment-collections/:id/payment-sessions` surfaces the core
  workflow's real error message instead of `[object Object]`.

### Changed
- Capture and refund calls send `Prefer: return=representation`, so the
  capture/refund entries stored on the session carry amount, status and
  `final_capture` instead of the id/status/links stub.

## 1.2.4 — 2026-09-11

### Changed
- **Code formatting & documentation only — no behavior changes.** The whole
  source tree is now formatted with Prettier (`npm run format` /
  `npm run format:check`; config in `.prettierrc`, plus `.editorconfig`), and
  every module, provider, model, API route, and admin component carries JSDoc.
  Two misplaced doc blocks were re-attached to the code they describe, empty
  `catch {}` blocks now state their intent, and a few naming/unused-parameter
  inconsistencies were tidied (`_input` → `input` in the card provider).

## 1.2.3 — 2026-09-08

### Changed
- **Docs & metadata only — no code changes.** Expanded npm keywords and
  sharpened the package description for discoverability; added `homepage` and
  `bugs` links to the npm page; README now shows the correct requirements
  (Node 20+, Medusa v2.12+), a monthly-downloads badge, and a Support section.

## 1.2.0 — 2026-09-02

### Fixed
- **A cart edit can no longer resurrect a stale-amount PayPal order.** The
  create-order `PayPal-Request-Id` now includes the cart total and currency.
  Previously it was derived from the cart id alone, so after the buyer changed
  the cart, the "create a fresh order" path was silently answered from PayPal's
  idempotency cache with the ORIGINAL order at the original total.
- **`capture-order` no longer reports success for a capture that never
  completed.** The existing-capture short-circuit now requires a demonstrably
  COMPLETED capture; a webhook-patched `capture_id` (which is also written for
  DENIED/PENDING captures) is verified against the live PayPal order before
  being returned as success, so a declined payment surfaces as retryable
  instead of "payment processed but order could not be finalized".
- **The capture-order idempotency key is now scoped per order.** A client
  reusing one `Idempotency-Key` header across two orders could previously
  receive order A's cached capture for order B. Also fixed the internal
  variable shadowing so the request-correlation UUID appears consistently in
  logs.
- **Canceling a captured payment no longer records success for a refund that
  failed.** Both providers' `cancelPayment` now reject FAILED/CANCELLED/DENIED
  refund statuses (PayPal returns 2xx for those too), matching the existing
  `refundPayment` gate.

### Added
- **Webhook-driven cart completion (safety net).** When a
  `PAYMENT.CAPTURE.COMPLETED` webhook arrives for a cart the buyer never
  finalized (closed tab or crash right after paying), the plugin now completes
  the cart server-side so a captured payment always produces an order. Races
  with the storefront's own completion are handled (whoever wins, the other
  treats it as success); genuine failures follow the webhook retry schedule and
  stay visible in the dead-letter queue. Disable with
  `PAYPAL_WEBHOOK_COMPLETE_CART=false`. New metric: `webhook_cart_completed`.

### Hardened
- **Metric writes are now atomic everywhere.** The module service's
  `recordMetric` uses the same single-statement `INSERT ... ON CONFLICT`
  upsert as the payment providers (shared `utils/metrics.ts`), so concurrent
  routes/webhooks can no longer lose increments to a read-modify-write race.
- **Settings singleton reads are deterministic.** All readers (module service
  and the providers' raw-SQL credential resolver) now order by `created_at
  ASC`, and a first-boot save race merges into the canonical row instead of
  leaving a divergent duplicate.
- **Webhook endpoints can be rate-limited** (opt-in, separate from the buyer
  routes): set `PAYPAL_WEBHOOK_RATE_LIMIT_MAX` /
  `PAYPAL_WEBHOOK_RATE_LIMIT_WINDOW_MS`. Deliberately NOT tied to
  `PAYPAL_RATE_LIMIT_MAX` — PayPal delivers from a handful of egress IPs, so a
  buyer-sized cap would throttle legitimate webhook bursts.
- **Card provider observability parity.** The advanced-card provider now
  records the same audit events and metrics as the wallet provider
  (`capture_success`/`capture_failed`, `refund_*`, `void_success`,
  `cancel_*`, `authorize_failed`), converts capture errors to `MedusaError`
  so real PayPal failure reasons are not masked in production, and preserves
  the `provider_id` passthrough in `updatePayment`.
- **Startup warning when `PAYPAL_SELLER_NONCE` is auto-generated** — in
  multi-instance deployments a per-process nonce can race the onboarding
  code_verifier; the warning tells operators to pin it.
- **Single source of truth for the BN code and API base URLs** (removed 4
  duplicated constants and 9 duplicated environment ternaries).
- `npm run typecheck` (full `tsc --noEmit`, admin UI included) now passes and
  runs in CI; added `@types/react`/`react` dev dependencies.

## 1.1.0

### Fixed (re-audit)
- **PayPal webhooks and the onboarding return bridge now work without a
  publishable API key.** Medusa applies its store publishable-key middleware to
  every `/store/*` route, and PayPal cannot send `x-publishable-api-key` — so
  webhook deliveries and onboarding return redirects to the old `/store/paypal/*`
  paths were rejected before the handlers ran. Both handlers are now also served
  from `/hooks/paypal/webhook` and `/hooks/paypal/onboard-return` (no key
  guard). New registrations use the `/hooks` URLs, and existing PayPal webhook
  registrations pointing at the legacy path are migrated in place (best-effort,
  on admin status view) via PayPal's webhook PATCH API. The legacy `/store`
  routes remain for deployments that inject the key at their edge.
- **Unapproved orders can no longer be booked as authorized.** `authorizePayment`
  treated a PayPal order in `CREATED`/`SAVED` status as authorized, letting a
  cart complete (order placed, inventory reserved) with no payment approved at
  PayPal at all. Only buyer-`APPROVED` orders now count.
- **PENDING / DECLINED captures are no longer booked as captured.** The
  idempotency branches of `authorizePayment` (both providers) keyed off the mere
  presence of a capture/authorization id and returned the settings-derived
  status. They now derive the status from the actual PayPal resource: a
  `COMPLETED` capture → captured; a `PENDING` (eCheck) capture → authorized
  (order placed, funds not claimed until the `CAPTURE.COMPLETED` webhook); a
  `DENIED`/`DECLINED`/`FAILED` capture → error.
- **Partial captures no longer charge the full amount.** Medusa never passes the
  requested capture amount to a provider — only the Medusa capture-row id (as
  `context.idempotency_key`). The providers now resolve the requested amount
  from that row, so an admin capturing €40 of a €100 authorization no longer
  sends a €100 capture to PayPal.
- **Stale PayPal orders are invalidated when the cart changes.** `updatePayment`
  now drops the stored `paypal.order_id` when the session amount/currency
  changes (before any capture/authorization), and `create-order` verifies a
  stored order's amount, currency, and state against the cart before reusing it
  — so a buyer who backs out of the PayPal popup and edits their cart is charged
  the new total, not the stale one.
- **Card provider no longer 422s on approved capture-intent orders.** Its
  `authorizePayment` called `/v2/checkout/orders/{id}/authorize` regardless of
  intent, which PayPal rejects (`UNSUPPORTED_INTENT`) for `CAPTURE`-intent
  orders — permanently stranding a checkout whose storefront capture call had
  failed after 3-D Secure approval. Approved orders now return `authorized` and
  the capture is routed by intent; `/authorize` is only called for
  `AUTHORIZE`-intent orders. The impossible create-order-then-authorize
  fallbacks (both providers) were replaced with clear errors.
- **Webhook processing no longer corrupts session data.** `PAYMENT.CAPTURE.REFUNDED`
  / `REVERSED` events carry a *refund* resource — its id was being stored as the
  session's `capture_id`. Identifiers are now extracted refund-aware (with the
  capture id taken from `related_ids` or the resource's "up" link), and patches
  no longer overwrite stored fields (e.g. `order_id`) with null when an event
  lacks them.
- **Partial refunds no longer cancel the payment session.** Refund events now
  compare the cumulative refunded total against the captured amount and keep the
  session status for partial refunds (recording the refund data); only full
  refunds transition the session to canceled.
- **Rate limiter can no longer be bypassed via `X-Forwarded-For`.** The client
  key now uses the right-most (proxy-appended) XFF entry instead of the
  left-most (client-forgeable) one.
- **`paypal-complete` no longer 500s on an empty/non-JSON body** (missing body
  guard before destructuring).
- **Client-supplied idempotency keys are now cart-scoped in `create-order`**, so
  a reused `Idempotency-Key` header across two carts can no longer return cart
  A's cached PayPal order (and amount) for cart B.
- **Circuit breaker is now keyed per host.** Failures of a non-PayPal host (e.g.
  the onboarding service) can no longer open the breaker and block live
  captures/refunds against a healthy PayPal API.
- **Raw-knex reads now respect soft deletes** (`paypal_connection` /
  `paypal_settings` lookups in the credential resolver filter `deleted_at`).
- **Removed the broken `./workflows` package export** (it pointed at a file that
  was never built; importing it always failed).

### Added (re-audit)
- `GET /store/paypal/config` now emits `disable_buttons` (from
  `paypal_settings.disableButtons` / `disable_buttons`), which the UI package
  has always read to build the SDK's `disable-funding` list.


### Fixed
- **Transient capture/refund failures now retry.** The `paypalFetchWithRetry`
  wrapper (jittered backoff on 5xx/429/timeout) was implemented but never wired
  in — capture and refund used the non-retrying path. They now retry safely: the
  `PayPal-Request-Id` idempotency key means a retry re-uses the same
  capture/refund instead of double-charging.
- **Provider `recordMetric` is now atomic.** The credential-resolver metric path
  used by the payment providers (capture/refund/authorize success & failure
  counters) now uses a single `INSERT … ON CONFLICT … count = count + 1` upsert
  instead of a read-modify-write, so concurrent captures/refunds no longer lose
  increments. (The module-service metric path remains best-effort and unchanged.)
- **Capture persisted-but-lost gap is now observable.** After a successful PayPal
  capture, session persistence is retried, and if it still fails the route logs
  CRITICAL and records a `capture_order_persist_failed` metric instead of
  silently swallowing the error (the webhook and `paypal-complete`'s live
  re-derivation remain the reconciliation backstop).
- **Card provider partial-capture idempotency key** now includes the amount, so
  two sequential partial captures of the same order are no longer deduplicated by
  PayPal into one (matching the wallet provider).

### Added
- **Asynchronous webhook processing.** The webhook route now verifies, persists,
  and acknowledges (200) immediately, then processes off the request path via a
  subscriber — so PayPal's ~15s delivery timeout is never tripped by slow
  downstream work. The retry cron additionally recovers events left in
  `processing` past a staleness threshold, so an event is never lost even if the
  event bus drops a message.
- **Opt-in rate limiting** on the public store payment routes (`create-order`,
  `capture-order`, `paypal-complete`). Disabled by default (a pass-through) so
  existing deployments are unaffected; enable by setting `PAYPAL_RATE_LIMIT_MAX`
  (and optionally `PAYPAL_RATE_LIMIT_WINDOW_MS`) once you've confirmed the real
  client IP reaches the app (e.g. behind a proxy that forwards `x-forwarded-for`).
- **Encryption-key guardrail.** When `PAYPAL_ENCRYPTION_KEY` is unset, secrets
  now emit a loud (production-flagged) warning; set `PAYPAL_ENCRYPTION_STRICT=true`
  to fail closed instead of persisting plaintext secrets.
- Additional unit tests: retry/circuit-breaker behavior, the rate limiter, the
  atomic metric upsert, and session-persistence retry.

### Changed
- **`client_token` is only issued when advanced card fields are enabled** — the
  PayPal-buttons flow uses just `client_id`, so an unauthenticated config fetch no
  longer hands out a card-fields token it won't use.
- **`postMessage` target origin** for the onboarding return popup is now
  configurable (`PAYPAL_ADMIN_ORIGIN`, falling back to the first `ADMIN_CORS`
  entry) instead of the `"*"` wildcard.
- **Shared provider base class.** The wallet and advanced-card providers now
  extend a common `PayPalProviderBase` for the identical credential/token
  handling, order lookups, idempotency keys, amount normalization, and status
  mapping — removing a large block of duplicated code. Behavior is unchanged.
- Centralized the PayPal partner-attribution (BN) code into a single constant and
  removed the unused `PayPalSellerClient` dead code.

## 1.0.2

### Fixed
- `toAmountNumber` no longer silently coerces a blank string (`""` / `"   "`) or a
  blank serialized `BigNumber` value to `0`. `Number("")` is `0`, so a blank amount
  could previously turn a partial refund/capture into a full one — it now throws
  instead, consistent with the function's existing guards against `NaN`/unparseable
  input.

### Added
- Unit test suite (vitest) covering the money-critical, IO-free logic:
  amount coercion & currency formatting, currency support checks, capture/refund
  status mapping, secret encryption/decryption (AES-256-GCM round-trip, tamper &
  missing-key handling), webhook signature request composition, the webhook state
  machine, retry scheduling, identifier extraction, and provider-id detection.
