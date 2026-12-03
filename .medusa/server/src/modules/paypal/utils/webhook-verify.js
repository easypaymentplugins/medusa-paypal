"use strict";
/**
 * Helpers for calling PayPal's `verify-webhook-signature` API correctly.
 *
 * PayPal computes the expected signature over the EXACT bytes it transmitted.
 * Re-serializing the parsed body (`JSON.stringify(req.body)`) can change those
 * bytes — key ordering, non-ASCII escaping (`José` vs `José`), number and
 * whitespace formatting — which makes verification intermittently return
 * FAILURE for legitimate webhooks. When the original raw body is available we
 * inject it verbatim as `webhook_event`; otherwise we fall back to serializing
 * the parsed body so behavior never regresses.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.rawBodyToString = rawBodyToString;
exports.composeVerifyRequestBody = composeVerifyRequestBody;
exports.resolveWebhookEventJson = resolveWebhookEventJson;
exports.resolveWebhookId = resolveWebhookId;
exports.isTrustedPayPalCertUrl = isTrustedPayPalCertUrl;
exports.isWebhookVerificationSuccess = isWebhookVerificationSuccess;
/** Normalize Medusa's `req.rawBody` (a Buffer when `preserveRawBody` is set) to a string. */
function rawBodyToString(rawBody) {
    if (rawBody == null) {
        return null;
    }
    if (typeof rawBody === "string") {
        return rawBody.length > 0 ? rawBody : null;
    }
    if (Buffer.isBuffer(rawBody)) {
        return rawBody.length > 0 ? rawBody.toString("utf8") : null;
    }
    if (rawBody instanceof Uint8Array) {
        return rawBody.length > 0 ? Buffer.from(rawBody).toString("utf8") : null;
    }
    return null;
}
/**
 * Compose the JSON request body for `verify-webhook-signature`.
 *
 * `fields` are the transmission headers + webhook_id; `webhookEventJson` is the
 * raw webhook body verbatim (preferred) or a serialized fallback. Undefined /
 * null header values are omitted. The webhook event is concatenated as raw JSON
 * (not re-encoded) so the bytes PayPal hashes match what it signed.
 */
function composeVerifyRequestBody(fields, webhookEventJson) {
    const head = Object.entries(fields)
        .filter(([, v]) => v !== undefined && v !== null)
        .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`)
        .join(",");
    return `{${head}${head ? "," : ""}"webhook_event":${webhookEventJson}}`;
}
/**
 * Pick the bytes to use for `webhook_event`: the raw body when present and
 * non-blank, otherwise a JSON serialization of the parsed body.
 */
function resolveWebhookEventJson(rawBody, parsedBody) {
    if (typeof rawBody === "string" && rawBody.trim().length > 0) {
        return rawBody;
    }
    return JSON.stringify(parsedBody ?? {});
}
/**
 * The registered webhook id for an environment. `settings` is the stored
 * settings `data`: the id registered by `ensureWebhookRegistration()` lives in
 * `api_details.webhook_ids[env]`. A top-level `webhook_ids` / `webhook_id_*`
 * is still honored, then the `PAYPAL_WEBHOOK_ID_*` env override.
 */
function resolveWebhookId(environment, settings) {
    const ids = {
        ...(settings?.webhook_ids || {}),
        ...(settings?.api_details?.webhook_ids || {}),
    };
    if (environment === "live") {
        return (ids.live ||
            settings?.webhook_id_live ||
            process.env.PAYPAL_WEBHOOK_ID_LIVE ||
            undefined);
    }
    return (ids.sandbox ||
        settings?.webhook_id_sandbox ||
        process.env.PAYPAL_WEBHOOK_ID_SANDBOX ||
        undefined);
}
/**
 * Whether a `paypal-cert-url` header points at PayPal: an https URL whose
 * host is `paypal.com` or a subdomain of it. PayPal serves certificates from
 * several hosts (`api.paypal.com`, `api.sandbox.paypal.com`, `api-m.*`), so a
 * fixed prefix list rejects genuine deliveries.
 */
function isTrustedPayPalCertUrl(certUrl) {
    try {
        const url = new URL(certUrl);
        if (url.protocol !== "https:")
            return false;
        const host = url.hostname.toLowerCase();
        return host === "paypal.com" || host.endsWith(".paypal.com");
    }
    catch {
        return false;
    }
}
/**
 * PayPal's verify-webhook-signature API answers `SUCCESS` or `FAILURE`.
 */
function isWebhookVerificationSuccess(status) {
    return String(status || "").toUpperCase() === "SUCCESS";
}
//# sourceMappingURL=webhook-verify.js.map