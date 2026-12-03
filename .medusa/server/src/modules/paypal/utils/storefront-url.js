"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveStorefrontUrl = resolveStorefrontUrl;
const clean = (value) => typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
/**
 * The storefront base URL used for PayPal's return/cancel URLs: admin setting,
 * then env, then the request's Origin.
 *
 * The Origin header is caller-controlled, and the result becomes a redirect
 * target, so it only counts when it exactly matches a STORE_CORS entry. Wildcard
 * and regex entries never match, which leaves the URL unset rather than trusted.
 */
function resolveStorefrontUrl({ configured, envUrl, origin, storeCors, }) {
    const explicit = clean(configured) || clean(envUrl);
    if (explicit) {
        return explicit;
    }
    const requestOrigin = clean(origin);
    if (!requestOrigin || typeof storeCors !== "string") {
        return undefined;
    }
    const allowed = storeCors.split(",").map(clean);
    return allowed.includes(requestOrigin) ? requestOrigin : undefined;
}
//# sourceMappingURL=storefront-url.js.map