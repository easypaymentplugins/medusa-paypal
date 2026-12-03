"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST = POST;
const utils_1 = require("@medusajs/framework/utils");
const crypto_1 = require("crypto");
const amounts_1 = require("../../../../modules/paypal/utils/amounts");
const currencies_1 = require("../../../../modules/paypal/utils/currencies");
const paypal_auth_1 = require("../../../../modules/paypal/utils/paypal-auth");
const partner_1 = require("../../../../modules/paypal/utils/partner");
const paypal_fetch_1 = require("../../../../modules/paypal/utils/paypal-fetch");
const payment_session_1 = require("../../../../modules/paypal/utils/payment-session");
const storefront_url_1 = require("../../../../modules/paypal/utils/storefront-url");
const order_context_1 = require("../../../../modules/paypal/utils/order-context");
/**
 * A merchant-entered name setting, or "" when it is unset. The admin form
 * pre-filled "PayPal" for the brand and card-statement names until 1.3.10, so
 * stores that saved it sent "PayPal" as their own business name; that value
 * is treated as unset (the brand name then falls back to the store's name).
 */
function merchantName(setting) {
    const name = typeof setting === "string" ? setting.trim() : "";
    return name.toLowerCase() === "paypal" ? "" : name;
}
function resolveIdempotencyKey(req, suffix, fallback) {
    const header = req.headers["idempotency-key"] ||
        req.headers["Idempotency-Key"] ||
        req.headers["x-idempotency-key"] ||
        req.headers["X-Idempotency-Key"];
    const key = Array.isArray(header) ? header[0] : header;
    if (key && String(key).trim()) {
        // The suffix must include the cart id (callers pass it): PayPal caches by
        // PayPal-Request-Id, so a client reusing one idempotency-key header across
        // two carts would otherwise get cart A's cached order (A's amount) back
        // for cart B.
        return `${String(key).trim()}-${suffix}`;
    }
    return fallback || `pp-${suffix}-${(0, crypto_1.randomUUID)()}`;
}
// Persist the PayPal order id onto the cart's PayPal payment session so that
// capture-order can bind the capture to the order this cart created. Resolved
// through the Payment module service (the previous direct-container resolve of
// "payment_collection"/"payment_session" did not exist in the request scope, so
// the id was silently never stored and every capture failed fail-closed).
async function attachPayPalOrderToSession(req, cartId, orderId) {
    const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, req.scope);
    if (!session) {
        return;
    }
    await (0, payment_session_1.updatePayPalSessionData)(session.session_id, {
        paypal: {
            ...(session.session_data.paypal || {}),
            order_id: orderId,
        },
    }, req.scope);
}
async function getExistingPayPalOrderId(req, cartId) {
    const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, req.scope);
    return (0, payment_session_1.getStoredPayPalOrderId)(session?.session_data);
}
/**
 * POST /store/paypal/create-order — create (or reuse) the PayPal order for a
 * cart and store its id on the cart's PayPal payment session.
 *
 * Returns `{ id }` — the PayPal order id the storefront hands to the JS SDK.
 * Line items and an amount breakdown are sent when `sendItemDetails` is on,
 * with rounding drift reconciled so PayPal's strict total checks pass. The
 * shipping address the buyer entered at checkout is sent with
 * `shipping_preference: SET_PROVIDED_ADDRESS` unless `sendShippingAddress` is
 * turned off.
 */
async function POST(req, res) {
    const paypal = req.scope.resolve("paypal_onboarding");
    const logger = req.scope.resolve(utils_1.ContainerRegistrationKeys.LOGGER);
    const requestId = (0, crypto_1.randomUUID)();
    let debugId = null;
    try {
        const body = (req.body || {});
        const cartId = body.cart_id;
        const isCardPayment = !!body.is_card_payment;
        if (!cartId || typeof cartId !== "string") {
            return res.status(400).json({ message: "cart_id is required" });
        }
        if (!cartId.startsWith("cart_")) {
            return res.status(400).json({ message: "Invalid cart_id format" });
        }
        // A stored order id is only reused after verifying it still matches the
        // cart (amount/currency/state) — see below, once the cart is loaded. Buyers
        // who back out of the PayPal popup and change their cart would otherwise be
        // charged the stale total.
        const existingOrderId = await getExistingPayPalOrderId(req, cartId);
        const query = req.scope.resolve("query");
        // NOTE: do not add `shipping_methods.*` here. Medusa's totals decorator
        // computes shipping from whatever shipping-method rows are loaded, so a
        // partial selection (e.g. `shipping_methods.id`, without `amount`) makes
        // `total`/`shipping_subtotal` come back WITHOUT shipping and the buyer is
        // under-charged. Left unrequested, the query computes every total below
        // (including `shipping_subtotal`) from the full cart.
        const { data } = await query.graph({
            entity: "cart",
            fields: [
                "id",
                "total",
                "subtotal",
                "item_subtotal",
                "shipping_subtotal",
                "shipping_total",
                "tax_total",
                "discount_total",
                "discount_subtotal",
                "currency_code",
                "region.currency_code",
                "items.title",
                "items.quantity",
                "items.unit_price",
                "items.subtotal",
                "items.tax_total",
                "items.total",
            ],
            filters: { id: cartId },
        });
        const cart = data?.[0] || null;
        if (!cart) {
            return res.status(404).json({ message: "Cart not found" });
        }
        const creds = await paypal.getActiveCredentials();
        const settings = await paypal
            .getSettings()
            .catch(() => ({}));
        const settingsData = (settings.data || {});
        const additionalSettings = settingsData.additional_settings || {};
        const apiDetails = settingsData.api_details || {};
        const advancedCardSettings = (settingsData.advanced_card_payments ||
            {});
        const threeDsRaw = typeof advancedCardSettings.threeDS === "string"
            ? advancedCardSettings.threeDS
            : "when_required";
        const threeDsMethod = isCardPayment
            ? threeDsRaw === "always"
                ? "SCA_ALWAYS"
                : "SCA_WHEN_REQUIRED"
            : null;
        const currencyConfig = (0, currencies_1.resolvePayPalCurrencyConfig)(apiDetails);
        const currency = (0, currencies_1.normalizeCurrencyCode)(cart.region?.currency_code ||
            cart.currency_code ||
            currencyConfig.fallback);
        (0, currencies_1.assertPayPalCurrencySupported)({
            currencyCode: currency,
            paypalCurrencyOverride: currencyConfig.override,
        });
        const exponent = (0, amounts_1.getCurrencyExponent)(currency);
        const totalMajor = Number(cart.total || 0);
        const value = totalMajor.toFixed(exponent);
        // The buyer enters the shipping address in the storefront before paying, so
        // it is sent with the order (`shipping_preference: SET_PROVIDED_ADDRESS`)
        // and PayPal shows it as fixed instead of offering the addresses on the
        // buyer's PayPal account. Required by PayPal's partner review, and PayPal
        // only applies Seller Protection to the address on the order. On by
        // default; `sendShippingAddress: false` (or
        // PAYPAL_SEND_SHIPPING_ADDRESS=false) turns it off. Deliberately a
        // SEPARATE query: adding relation fields to the totals query above has
        // broken the totals decorator before (see the shipping_methods warning).
        const sendShippingAddress = additionalSettings.sendShippingAddress !== false &&
            String(process.env.PAYPAL_SEND_SHIPPING_ADDRESS || "")
                .trim()
                .toLowerCase() !== "false";
        let paypalShipping = null;
        if (sendShippingAddress) {
            try {
                const { data: addrData } = await query.graph({
                    entity: "cart",
                    fields: [
                        "id",
                        "shipping_address.first_name",
                        "shipping_address.last_name",
                        "shipping_address.address_1",
                        "shipping_address.address_2",
                        "shipping_address.city",
                        "shipping_address.province",
                        "shipping_address.postal_code",
                        "shipping_address.country_code",
                    ],
                    filters: { id: cartId },
                });
                // Null for a cart without a complete address (e.g. digital goods):
                // PayPal rejects incomplete addresses, so none is sent then.
                paypalShipping = (0, order_context_1.buildPayPalShipping)(addrData?.[0]?.shipping_address);
            }
            catch (e) {
                // The address is an addition to the order, never a checkout blocker.
                logger.warn(`[paypal] create-order: could not read the shipping address (request_id=${requestId}): ${e instanceof Error ? e.message : String(e)}`);
            }
        }
        // Reuse the stored PayPal order only when it still matches the cart: same
        // amount, same currency, same shipping address, and still in a reusable
        // (pre-terminal) state. On
        // mismatch fall through and create a fresh order (which replaces the
        // stored id on the session). If PayPal can't be reached for the check,
        // reuse the stored id — matching the previous behavior rather than
        // blocking checkout on a transient error.
        if (existingOrderId) {
            try {
                const checkBase = (0, paypal_auth_1.getPayPalApiBase)(creds.environment);
                const checkToken = await paypal.getAppAccessToken();
                const checkResp = await (0, paypal_fetch_1.paypalFetch)(`${checkBase}/v2/checkout/orders/${encodeURIComponent(existingOrderId)}`, {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${checkToken}`,
                        "Content-Type": "application/json",
                    },
                });
                if (checkResp.ok) {
                    const existingOrder = await checkResp.json();
                    const existingAmount = existingOrder?.purchase_units?.[0]?.amount;
                    const existingStatus = String(existingOrder?.status || "").toUpperCase();
                    const reusableStatus = [
                        "CREATED",
                        "APPROVED",
                        "PAYER_ACTION_REQUIRED",
                    ].includes(existingStatus);
                    const amountMatches = String(existingAmount?.value || "") === value &&
                        String(existingAmount?.currency_code || "").toUpperCase() ===
                            currency;
                    // An order created for a previous address would show (and protect)
                    // the wrong destination, so it is replaced when the address changed.
                    const shippingMatches = !paypalShipping ||
                        (0, order_context_1.sameShipping)(existingOrder?.purchase_units?.[0]?.shipping, paypalShipping);
                    if (reusableStatus && amountMatches && shippingMatches) {
                        return res.json({ id: existingOrderId });
                    }
                    if (existingStatus === "COMPLETED") {
                        // Already paid — never mint a second order for this cart.
                        return res.json({ id: existingOrderId });
                    }
                    logger.info(`[paypal] create-order: stored order ${existingOrderId} is stale (status=${existingStatus}, amount=${existingAmount?.value} ${existingAmount?.currency_code} vs cart ${value} ${currency}, shipping_matches=${shippingMatches}) — creating a fresh order (request_id=${requestId})`);
                }
                else if (checkResp.status !== 404) {
                    // Transient PayPal-side failure: reuse rather than block checkout.
                    return res.json({ id: existingOrderId });
                }
                // 404: the stored order no longer exists (e.g. environment switched) —
                // fall through and create a fresh one.
            }
            catch {
                return res.json({ id: existingOrderId });
            }
        }
        const paymentActionRaw = typeof additionalSettings.paymentAction === "string"
            ? additionalSettings.paymentAction
            : "capture";
        const paymentAction = paymentActionRaw === "authorize" ? "AUTHORIZE" : "CAPTURE";
        const brandName = merchantName(additionalSettings.brandName) || undefined;
        const landingPage = (0, order_context_1.resolveLandingPage)(additionalSettings.landingPage);
        const requireInstantPayment = typeof additionalSettings.requireInstantPayment === "boolean"
            ? additionalSettings.requireInstantPayment
            : undefined;
        const sendItemDetails = additionalSettings.sendItemDetails !== false;
        const statementName = merchantName(additionalSettings.creditCardStatementName);
        const invoicePrefix = typeof additionalSettings.invoicePrefix === "string"
            ? additionalSettings.invoicePrefix
            : "";
        const cartIdSuffix = cart.id.slice(-12).toUpperCase();
        const invoiceId = `${invoicePrefix}${cartIdSuffix}`.trim() || cart.id;
        const storefrontUrl = (0, storefront_url_1.resolveStorefrontUrl)({
            configured: apiDetails.storefront_url,
            envUrl: process.env.STOREFRONT_URL || process.env.STORE_URL,
            origin: req.headers.origin,
            storeCors: req.scope.resolve(utils_1.ContainerRegistrationKeys.CONFIG_MODULE)
                .projectConfig.http.storeCors,
        });
        const returnUrl = storefrontUrl ? `${storefrontUrl}/checkout` : undefined;
        const cancelUrl = storefrontUrl ? `${storefrontUrl}/cart` : undefined;
        // brand_name should show the MERCHANT, not "PayPal": use the admin-set
        // brand name, falling back to the store's own name (PayPal partner review,
        // 2026-10-06).
        let resolvedBrandName = brandName;
        if (!resolvedBrandName) {
            try {
                const { data: storeData } = await query.graph({
                    entity: "store",
                    fields: ["name"],
                });
                const storeName = String(storeData?.[0]?.name || "").trim();
                if (storeName)
                    resolvedBrandName = storeName;
            }
            catch {
                // brand name is cosmetic — never block checkout on it
            }
        }
        // PayPal deprecated the order-level application_context: the checkout
        // experience now rides on payment_source.paypal.experience_context (and
        // payment_source.card.experience_context for the 3DS redirect URLs).
        // landing_page LOGIN and user_action PAY_NOW are what PayPal's partner
        // review asks for; the admin can still pick the guest checkout page.
        const experienceContext = {
            ...(resolvedBrandName
                ? { brand_name: resolvedBrandName.slice(0, 127) }
                : {}),
            landing_page: landingPage,
            user_action: "PAY_NOW",
            ...(requireInstantPayment
                ? { payment_method_preference: "IMMEDIATE_PAYMENT_REQUIRED" }
                : {}),
            ...(returnUrl ? { return_url: returnUrl } : {}),
            ...(cancelUrl ? { cancel_url: cancelUrl } : {}),
        };
        // Medusa v2's `cart.subtotal` is items PLUS shipping (pre-tax, pre-discount)
        // and its `total` is `subtotal + tax_total - discount_subtotal`. The PayPal
        // breakdown needs the item-only subtotal for `item_total` — using
        // `cart.subtotal` here made every cart with a shipping charge grow a bogus
        // "Line Item Amount Offset" item worth the shipping fee plus a matching
        // fake `shipping_discount` to make the numbers balance.
        // Likewise `shipping_total` includes the tax on shipping, which
        // `tax_total` already carries — PayPal's `shipping` must be the pre-tax
        // `shipping_subtotal` or the breakdown is short by the shipping tax.
        const shippingMajor = Number(cart.shipping_subtotal ?? cart.shipping_total ?? 0);
        const subtotalMajor = cart.item_subtotal !== undefined && cart.item_subtotal !== null
            ? Number(cart.item_subtotal || 0)
            : Number(cart.subtotal || 0) - shippingMajor;
        const taxMajor = Number(cart.tax_total || 0);
        // `discount_subtotal` is the pre-tax discount actually subtracted from the
        // total; `discount_total` also carries the discount's tax share.
        const discountMajor = Number(cart.discount_subtotal ?? cart.discount_total ?? 0);
        const lineItems = Array.isArray(cart.items)
            ? cart.items
            : [];
        const purchaseItemsRaw = sendItemDetails
            ? lineItems
                .map((item) => {
                const quantity = Number(item?.quantity || 0);
                const lineSubtotalMajor = Number(item?.subtotal ?? Number(item?.unit_price || 0) * quantity);
                const unitAmount = quantity > 0
                    ? parseFloat((lineSubtotalMajor / quantity).toFixed(exponent))
                    : 0;
                if (!quantity ||
                    Number.isNaN(quantity) ||
                    Number.isNaN(unitAmount)) {
                    return null;
                }
                return {
                    quantity,
                    unitAmount,
                    paypalItem: {
                        name: String(item?.title || "Item").slice(0, 127),
                        quantity: String(Math.max(1, quantity)),
                        unit_amount: {
                            currency_code: currency,
                            value: unitAmount.toFixed(exponent),
                        },
                    },
                };
            })
                .filter(Boolean)
            : [];
        const roundedItemSum = purchaseItemsRaw.reduce((sum, item) => sum + item.unitAmount * item.quantity, 0);
        const roundedItemSumFixed = parseFloat(roundedItemSum.toFixed(exponent));
        const finalPurchaseItems = purchaseItemsRaw.map((item) => item.paypalItem);
        // Reconcile rounding drift so the items we send sum to the cart subtotal.
        if (finalPurchaseItems.length > 0) {
            const diff = parseFloat((subtotalMajor - roundedItemSumFixed).toFixed(exponent));
            if (Math.abs(diff) > 0.000001) {
                finalPurchaseItems.push({
                    name: "Line Item Amount Offset",
                    quantity: "1",
                    unit_amount: {
                        currency_code: currency,
                        value: diff.toFixed(exponent),
                    },
                });
            }
        }
        // Only send line items (and an item_total) when we actually have them.
        const sendItems = finalPurchaseItems.length > 0;
        // item_total MUST equal the exact sum of (unit_amount * quantity) of the
        // items we send; otherwise PayPal rejects with ITEM_TOTAL_MISMATCH.
        const itemsTotalMajor = sendItems
            ? parseFloat(finalPurchaseItems
                .reduce((sum, it) => sum + Number(it.unit_amount.value) * Number(it.quantity), 0)
                .toFixed(exponent))
            : 0;
        const discountValue = discountMajor;
        // Build a breakdown only when we send line items. A breakdown whose
        // item_total has no matching items (or items with no item_total) is
        // rejected by PayPal, so with no items we send just the order total.
        const breakdown = {};
        if (sendItems) {
            if (itemsTotalMajor > 0) {
                breakdown.item_total = {
                    currency_code: currency,
                    value: itemsTotalMajor.toFixed(exponent),
                };
            }
            if (shippingMajor > 0) {
                breakdown.shipping = {
                    currency_code: currency,
                    value: shippingMajor.toFixed(exponent),
                };
            }
            if (taxMajor > 0) {
                breakdown.tax_total = {
                    currency_code: currency,
                    value: taxMajor.toFixed(exponent),
                };
            }
            if (discountValue > 0) {
                breakdown.discount = {
                    currency_code: currency,
                    value: discountValue.toFixed(exponent),
                };
            }
            const breakdownSum = parseFloat((itemsTotalMajor + shippingMajor + taxMajor - discountValue).toFixed(exponent));
            if (Math.abs(breakdownSum - totalMajor) > 0.000001) {
                const gap = parseFloat((totalMajor - breakdownSum).toFixed(exponent));
                if (gap > 0) {
                    breakdown.tax_total = {
                        currency_code: currency,
                        value: parseFloat((Number(breakdown.tax_total?.value || 0) + gap).toFixed(exponent)).toFixed(exponent),
                    };
                }
                else {
                    breakdown.shipping_discount = {
                        currency_code: currency,
                        value: Math.abs(gap).toFixed(exponent),
                    };
                }
            }
        }
        logger.debug(`[paypal] create-order line items (request_id=${requestId}): send_item_details=${sendItemDetails}, cart_items=${lineItems.length}, sent_items=${finalPurchaseItems.length}, items_total=${itemsTotalMajor}, subtotal=${subtotalMajor}, total=${totalMajor}`);
        // Use the module's cached app access token (single-flight refresh, ~9h TTL)
        // instead of minting a fresh OAuth token on every create-order call.
        const base = (0, paypal_auth_1.getPayPalApiBase)(creds.environment);
        const accessToken = await paypal.getAppAccessToken();
        // Deterministic-per-(cart, amount, currency, address) idempotency key for
        // the PayPal call. The amount/currency MUST be part of the key: PayPal
        // replays the cached response for a reused PayPal-Request-Id, so a key
        // derived from the cart id alone would return the ORIGINAL order (at the
        // original total) when the buyer changes the cart and a fresh order is
        // minted — silently re-charging the stale amount and defeating the
        // staleness check above. The same goes for the shipping address now that
        // it is part of the order. Kept distinct from `requestId` (the
        // log/response correlation id declared at the top of POST) so the two
        // never shadow each other.
        const buildRequestId = (shipping) => {
            const shippingKey = shipping ? `-${(0, order_context_1.shippingFingerprint)(shipping)}` : "";
            return resolveIdempotencyKey(req, `create-order-${cart.id}-${value}-${currency}${shippingKey}`, `pp-create-${cart.id}-${value}-${currency}${shippingKey}`);
        };
        const sendCreateOrder = (shipping) => (0, paypal_fetch_1.paypalFetch)(`${base}/v2/checkout/orders`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
                "PayPal-Request-Id": buildRequestId(shipping),
                "PayPal-Partner-Attribution-Id": partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID,
            },
            body: JSON.stringify({
                intent: paymentAction,
                purchase_units: [
                    {
                        reference_id: "default",
                        // custom_id belongs on the purchase unit (the order object has
                        // no such field): PayPal copies it onto capture/refund webhook
                        // resources, letting webhooks resolve the session directly
                        // without a scan.
                        custom_id: cart.id,
                        invoice_id: invoiceId,
                        ...(statementName
                            ? { soft_descriptor: statementName.slice(0, 22) }
                            : {}),
                        amount: {
                            currency_code: currency,
                            value,
                            ...(Object.keys(breakdown).length > 0 ? { breakdown } : {}),
                        },
                        ...(finalPurchaseItems.length > 0
                            ? { items: finalPurchaseItems }
                            : {}),
                        ...(shipping ? { shipping } : {}),
                    },
                ],
                payment_source: isCardPayment
                    ? {
                        card: {
                            ...(threeDsMethod
                                ? {
                                    attributes: {
                                        verification: { method: threeDsMethod },
                                    },
                                }
                                : {}),
                            // Card orders only take the 3DS redirect URLs here; the rest
                            // of experience_context (shipping_preference included) is a
                            // PayPal-wallet concept.
                            experience_context: {
                                ...(returnUrl ? { return_url: returnUrl } : {}),
                                ...(cancelUrl ? { cancel_url: cancelUrl } : {}),
                            },
                        },
                    }
                    : {
                        paypal: {
                            experience_context: {
                                ...experienceContext,
                                ...(shipping
                                    ? { shipping_preference: "SET_PROVIDED_ADDRESS" }
                                    : {}),
                            },
                        },
                    },
            }),
        });
        let ppResp = await sendCreateOrder(paypalShipping);
        let ppText = await ppResp.text();
        debugId = ppResp.headers.get("paypal-debug-id");
        // PayPal validates a provided address and rejects ones it cannot use. An
        // address problem must not cost the sale: create the order without it and
        // let the buyer pick an address in PayPal, as before 1.3.9.
        if (!ppResp.ok &&
            paypalShipping &&
            (0, order_context_1.isShippingAddressRejection)(ppResp.status, ppText)) {
            logger.warn(`[paypal] create-order: PayPal rejected the shipping address (debug_id=${debugId ?? "n/a"}, request_id=${requestId}) — retrying without it: ${ppText.slice(0, 500)}`);
            ppResp = await sendCreateOrder(null);
            ppText = await ppResp.text();
            debugId = ppResp.headers.get("paypal-debug-id");
        }
        if (!ppResp.ok) {
            throw new Error(`PayPal create order error (${ppResp.status}): ${ppText}${debugId ? ` debug_id=${debugId}` : ""}`);
        }
        const order = JSON.parse(ppText);
        await attachPayPalOrderToSession(req, cart.id, order.id);
        try {
            await paypal.recordMetric("create_order_success");
        }
        catch {
            // Metrics are best-effort; never fail the order because of them.
        }
        return res.json({ id: order.id });
    }
    catch (e) {
        const body = (req.body || {});
        logger.error(`[paypal] create-order failed (request_id=${requestId}, cart_id=${body.cart_id ?? "n/a"}, debug_id=${debugId ?? "n/a"}): ${e?.message ?? String(e)}`, e instanceof Error ? e : undefined);
        try {
            await paypal.recordAuditEvent("create_order_failed", {
                cart_id: body.cart_id,
                debug_id: debugId,
                request_id: requestId,
                message: e?.message || String(e),
            });
            await paypal.recordMetric("create_order_failed");
        }
        catch {
            // Audit/metric writes are best-effort.
        }
        const rawMessage = e?.message || "";
        const isCurrencyError = rawMessage.includes("PayPal does not support currency") ||
            rawMessage.includes("PayPal is configured for");
        const status = isCurrencyError ? 400 : 500;
        const message = isCurrencyError
            ? rawMessage
            : "Failed to create PayPal order";
        return res.status(status).json({ message, request_id: requestId });
    }
}
//# sourceMappingURL=route.js.map