"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POST = POST;
const utils_1 = require("@medusajs/framework/utils");
const crypto_1 = require("crypto");
const paypal_auth_1 = require("../../../../modules/paypal/utils/paypal-auth");
const partner_1 = require("../../../../modules/paypal/utils/partner");
const paypal_fetch_1 = require("../../../../modules/paypal/utils/paypal-fetch");
const decline_codes_1 = require("../../../../modules/paypal/utils/decline-codes");
const status_utils_1 = require("../../../../modules/paypal/payment-provider/status-utils");
const payment_session_1 = require("../../../../modules/paypal/utils/payment-session");
/** Shape of a PayPal order id — rejects anything that is not one before it hits the API. */
const PAYPAL_ORDER_ID_RE = /^[A-Z0-9]{10,25}$/;
function resolveIdempotencyKey(req, suffix, fallback) {
    const header = req.headers["idempotency-key"] ||
        req.headers["Idempotency-Key"] ||
        req.headers["x-idempotency-key"] ||
        req.headers["X-Idempotency-Key"];
    const key = Array.isArray(header) ? header[0] : header;
    if (key && String(key).trim()) {
        return `${String(key).trim()}-${suffix}`;
    }
    return fallback || `pp-${suffix}-${(0, crypto_1.randomUUID)()}`;
}
/**
 * Persist the capture onto the cart's PayPal session. Returns `true` when the
 * data was written (or there was nothing to write because no session exists),
 * and `false` when the write ultimately failed after retries. The caller must
 * NOT silently treat a `false` here as success: the funds were captured at
 * PayPal, so a persistence failure has to be recorded/alerted (the webhook and
 * paypal-complete's live re-derivation are the reconciliation backstop).
 */
async function attachPayPalCaptureToSession(cartId, orderId, capture, scope) {
    const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, scope);
    if (!session) {
        console.warn("[PayPal] attachPayPalCaptureToSession: no session found for cart", cartId);
        return true;
    }
    const captureId = capture?.purchase_units?.[0]?.payments?.captures?.[0]?.id || capture?.id;
    try {
        await (0, payment_session_1.updatePayPalSessionData)(session.session_id, {
            paypal: {
                ...((session.session_data || {}).paypal || {}),
                order_id: orderId,
                capture_id: captureId,
                capture,
            },
        }, scope);
        return true;
    }
    catch (e) {
        console.error("[PayPal] attachPayPalCaptureToSession failed:", e instanceof Error ? e.message : e);
        return false;
    }
}
/** Authorize-intent counterpart of `attachPayPalCaptureToSession`; same contract. */
async function attachPayPalAuthorizationToSession(cartId, orderId, authorization, scope) {
    const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, scope);
    if (!session) {
        console.warn("[PayPal] attachPayPalAuthorizationToSession: no session found for cart", cartId);
        return true;
    }
    const authorizationId = authorization?.purchase_units?.[0]?.payments?.authorizations?.[0]?.id;
    try {
        await (0, payment_session_1.updatePayPalSessionData)(session.session_id, {
            paypal: {
                ...((session.session_data || {}).paypal || {}),
                order_id: orderId,
                authorization_id: authorizationId,
                authorization,
            },
        }, scope);
        return true;
    }
    catch (e) {
        console.error("[PayPal] attachPayPalAuthorizationToSession failed:", e instanceof Error ? e.message : e);
        return false;
    }
}
/**
 * Return the session's existing capture ONLY when it demonstrably COMPLETED.
 *
 * The session can carry a capture that never settled: the webhook processor
 * patches `capture_id` onto the session for every capture event, including
 * PAYMENT.CAPTURE.DENIED and PENDING. Blindly short-circuiting on any stored
 * capture would report success to the storefront for a payment that was
 * declined — the buyer would then hit "payment processed but order could not
 * be finalized" instead of being able to retry.
 *
 * - stored capture object with a known status: COMPLETED → return it,
 *   anything else → null (fall through and attempt a real capture).
 * - bare `capture_id` (or a capture object whose status can't be read):
 *   verify against the live PayPal order. If PayPal can't be reached, return
 *   the stored data — the previous fail-safe behavior — since attempting a
 *   fresh capture against an unreachable PayPal would fail anyway.
 */
async function getExistingCompletedCapture(cartId, orderId, scope, fetchLiveOrder) {
    try {
        const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, scope);
        if (!session)
            return null;
        const paypalData = (session.session_data || {}).paypal || {};
        const existingOrderId = String(paypalData.order_id || "");
        if (existingOrderId && existingOrderId !== orderId)
            return null;
        const stored = paypalData.capture;
        if (stored) {
            const storedStatus = (0, status_utils_1.extractCaptureStatus)(stored);
            if (storedStatus === "COMPLETED")
                return stored;
            if (storedStatus)
                return null;
            // no readable status on the stored object — verify live below
        }
        if (!stored && !paypalData.capture_id)
            return null;
        let order;
        try {
            order = await fetchLiveOrder();
        }
        catch {
            return stored || { id: paypalData.capture_id };
        }
        const liveCapture = order?.purchase_units?.[0]?.payments?.captures?.[0];
        if (liveCapture && (0, status_utils_1.extractCaptureStatus)(liveCapture) === "COMPLETED") {
            return liveCapture;
        }
        return null;
    }
    catch {
        return null;
    }
}
/**
 * POST /store/paypal/capture-order — capture (or, for authorize-intent
 * merchants, authorize) the PayPal order the buyer just approved.
 *
 * Fail-closed: the supplied `order_id` must equal the id create-order stored
 * on this cart's session, and only a COMPLETED capture is reported as success.
 * Responds `{ capture }` or `{ authorization }` with the raw PayPal resource.
 */
async function POST(req, res) {
    const paypal = req.scope.resolve("paypal_onboarding");
    const logger = req.scope.resolve(utils_1.ContainerRegistrationKeys.LOGGER);
    const requestId = (0, crypto_1.randomUUID)();
    const { scope } = req;
    let debugId = null;
    try {
        const body = (req.body || {});
        const cartId = body.cart_id;
        const orderId = body.order_id;
        if (!cartId || !orderId) {
            return res
                .status(400)
                .json({ message: "cart_id and order_id are required" });
        }
        if (typeof cartId !== "string" || !cartId.startsWith("cart_")) {
            return res.status(400).json({ message: "Invalid cart_id format" });
        }
        if (!PAYPAL_ORDER_ID_RE.test(orderId)) {
            return res.status(400).json({ message: "Invalid order_id format" });
        }
        // Bind the capture to the cart's own PayPal session, fail-closed: the
        // order_id MUST be the one this cart's session created (stored by
        // create-order). This prevents capturing an arbitrary, caller-supplied
        // order_id against the merchant account.
        const session = await (0, payment_session_1.findPayPalSessionForCart)(cartId, scope);
        const sessionOrderId = (0, payment_session_1.getStoredPayPalOrderId)(session?.session_data);
        if (!session || !sessionOrderId) {
            return res.status(409).json({
                message: "No PayPal order is associated with this cart's payment session",
            });
        }
        if (sessionOrderId !== orderId) {
            return res.status(400).json({
                message: "order_id does not match the payment session for this cart",
            });
        }
        const creds = await paypal.getActiveCredentials();
        // Cached app access token (single-flight refresh) — avoids an OAuth
        // round-trip on every capture-order call.
        const base = (0, paypal_auth_1.getPayPalApiBase)(creds.environment);
        const accessToken = await paypal.getAppAccessToken();
        const fetchLiveOrder = async () => {
            const resp = await (0, paypal_fetch_1.paypalFetchWithRetry)(`${base}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
            });
            if (!resp.ok) {
                throw new Error(`PayPal get order error (${resp.status})`);
            }
            return resp.json();
        };
        const existingCapture = await getExistingCompletedCapture(cartId, orderId, scope, fetchLiveOrder);
        if (existingCapture) {
            return res.json({ capture: existingCapture });
        }
        const settings = await paypal.getSettings().catch(() => ({}));
        const data = settings && typeof settings === "object" && "data" in settings
            ? (settings.data ?? {})
            : {};
        const additionalSettings = (data.additional_settings || {});
        const paymentAction = typeof additionalSettings.paymentAction === "string"
            ? additionalSettings.paymentAction
            : "capture";
        // The suffix must include the order id: PayPal deduplicates by
        // PayPal-Request-Id, so a client reusing one Idempotency-Key header across
        // two different orders would otherwise get order A's cached capture back
        // for order B. Named `paypalRequestId` so it never shadows `requestId`
        // (the log/response correlation UUID declared at the top of POST).
        const paypalRequestId = resolveIdempotencyKey(req, `capture-order-${orderId}`, `pp-capture-${orderId}`);
        const safeOrderId = encodeURIComponent(orderId);
        const endpoint = paymentAction === "authorize"
            ? `${base}/v2/checkout/orders/${safeOrderId}/authorize`
            : `${base}/v2/checkout/orders/${safeOrderId}/capture`;
        // Retry transient 5xx/429/timeout/network errors: the PayPal-Request-Id
        // makes the capture idempotent, so a retry replays the same capture.
        const ppResp = await (0, paypal_fetch_1.paypalFetchWithRetry)(endpoint, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
                "PayPal-Request-Id": paypalRequestId,
                "PayPal-Partner-Attribution-Id": partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID,
            },
        });
        const ppText = await ppResp.text();
        debugId = ppResp.headers.get("paypal-debug-id");
        if (!ppResp.ok) {
            // A 4xx decline (INSTRUMENT_DECLINED & co.) is the buyer's problem to
            // fix, not a server failure: surface a structured, buyer-readable
            // decline instead of a generic 500.
            let errBody = null;
            try {
                errBody = JSON.parse(ppText);
            }
            catch {
                // non-JSON error body — fall through to the generic error
            }
            const decline = (0, decline_codes_1.extractPayPalDecline)(errBody);
            if (decline && ppResp.status < 500) {
                logger.warn(`[paypal] capture declined (request_id=${requestId}, order_id=${orderId}, code=${decline.code}${debugId ? `, debug_id=${debugId}` : ""})`);
                await paypal.recordMetric("capture_order_declined").catch(() => { });
                return res.status(402).json({
                    message: decline.message,
                    decline,
                    request_id: requestId,
                });
            }
            throw new Error(`PayPal capture error (${ppResp.status}): ${ppText}${debugId ? ` debug_id=${debugId}` : ""}`);
        }
        const payload = JSON.parse(ppText);
        let persisted = true;
        if (paymentAction === "authorize") {
            persisted = await attachPayPalAuthorizationToSession(cartId, orderId, payload, req.scope);
        }
        else {
            // A 2xx capture response does NOT guarantee the funds settled: PayPal
            // returns 201 for PENDING (pending review / eCheck), DECLINED and FAILED
            // captures too. Returning those to the storefront as a successful capture
            // would let it finalize the cart for a payment that never completed, so
            // only a COMPLETED capture is reported as success — the webhook will
            // reconcile a later PENDING→COMPLETED transition.
            const captureStatus = (0, status_utils_1.extractCaptureStatus)(payload);
            if (captureStatus === "DECLINED" || captureStatus === "FAILED") {
                const decline = (0, decline_codes_1.extractPayPalDecline)(payload) ?? {
                    code: captureStatus,
                    message: "The payment was declined. Please try again or use a different payment method.",
                    retryable: true,
                };
                logger.warn(`[paypal] capture declined (request_id=${requestId}, order_id=${orderId}, code=${decline.code}${debugId ? `, debug_id=${debugId}` : ""})`);
                await paypal.recordMetric("capture_order_declined").catch(() => { });
                return res.status(402).json({
                    message: decline.message,
                    decline,
                    request_id: requestId,
                });
            }
            if (captureStatus !== "COMPLETED") {
                throw new Error(`PayPal capture did not complete (status=${captureStatus || "UNKNOWN"})${debugId ? ` debug_id=${debugId}` : ""}`);
            }
            persisted = await attachPayPalCaptureToSession(cartId, orderId, payload, req.scope);
        }
        // The PayPal operation itself succeeded. If we could not persist it onto the
        // Medusa session, the money is (authorized/)captured but Medusa doesn't yet
        // record it — record a metric and log CRITICAL so it's observable/alertable.
        // We still return success to the storefront: re-capturing would hit
        // ORDER_ALREADY_CAPTURED, and both the webhook and paypal-complete's live
        // PayPal re-derivation reconcile the session afterward.
        if (!persisted) {
            logger.error(`[paypal] CRITICAL: ${paymentAction === "authorize" ? "authorization" : "capture"} succeeded at PayPal but could not be persisted to the session (request_id=${requestId}, cart_id=${cartId}, order_id=${orderId})`);
            try {
                await paypal.recordMetric(paymentAction === "authorize"
                    ? "authorize_order_persist_failed"
                    : "capture_order_persist_failed");
            }
            catch {
                // Metrics are best-effort.
            }
        }
        try {
            await paypal.recordMetric(paymentAction === "authorize"
                ? "authorize_order_success"
                : "capture_order_success");
        }
        catch {
            // Metrics are best-effort; the capture already succeeded.
        }
        return paymentAction === "authorize"
            ? res.json({ authorization: payload })
            : res.json({ capture: payload });
    }
    catch (e) {
        const body = (req.body || {});
        logger.error(`[paypal] capture-order failed (request_id=${requestId}, cart_id=${body.cart_id ?? "n/a"}, order_id=${body.order_id ?? "n/a"}, debug_id=${debugId ?? "n/a"}): ${e?.message ?? String(e)}`, e instanceof Error ? e : undefined);
        try {
            await paypal.recordAuditEvent("capture_order_failed", {
                cart_id: body.cart_id,
                order_id: body.order_id,
                debug_id: debugId,
                request_id: requestId,
                message: e?.message || String(e),
            });
            await paypal.recordMetric("capture_order_failed");
        }
        catch {
            // Audit/metric writes are best-effort.
        }
        return res.status(500).json({
            message: "Failed to capture PayPal order",
            request_id: requestId,
        });
    }
}
//# sourceMappingURL=route.js.map