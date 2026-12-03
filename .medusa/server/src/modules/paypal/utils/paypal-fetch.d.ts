/**
 * Outbound HTTP for PayPal API calls with timeout, circuit breaker, and
 * optional retry for critical payment operations.
 */
/**
 * Guarantee the BN code on every request to PayPal.
 *
 * Call sites used to add the header themselves, and several (order lookups,
 * webhook verification, the invoice subscriber) did not, so those calls went
 * out unattributed. Enforcing it here means a new call site cannot forget.
 * A header the caller already set is kept, and non-PayPal hosts (the partner
 * onboarding service, alert webhooks) are left alone. The original shape of
 * `headers` is preserved so the request log shows them as the caller wrote
 * them.
 */
export declare function withPartnerAttribution(input: string | URL, init?: RequestInit): RequestInit;
export declare const PAYPAL_HTTP_TIMEOUT_MS: number;
export declare class CircuitOpenError extends Error {
    constructor();
}
/**
 * `fetch` with a default timeout (`PAYPAL_HTTP_TIMEOUT_MS`) and a per-host
 * circuit breaker. 5xx responses and network/timeout errors count as failures;
 * once the breaker opens, calls to that host reject immediately with
 * `CircuitOpenError` until the half-open probe succeeds. Requests to PayPal
 * always carry the partner attribution (BN) header: see
 * `withPartnerAttribution`.
 */
export declare function paypalFetch(input: string | URL, requestInit?: RequestInit): Promise<Response>;
/**
 * `paypalFetch` with bounded exponential-backoff retries on 5xx/429, timeouts,
 * and an open circuit. Only use for calls that are idempotent on PayPal's side
 * (i.e. carry a `PayPal-Request-Id`) — otherwise a retry can double-charge.
 */
export declare function paypalFetchWithRetry(input: string | URL, init?: RequestInit): Promise<Response>;
//# sourceMappingURL=paypal-fetch.d.ts.map