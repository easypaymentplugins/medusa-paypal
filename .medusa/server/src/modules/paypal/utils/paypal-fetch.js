"use strict";
/**
 * Outbound HTTP for PayPal API calls with timeout, circuit breaker, and
 * optional retry for critical payment operations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CircuitOpenError = exports.PAYPAL_HTTP_TIMEOUT_MS = void 0;
exports.withPartnerAttribution = withPartnerAttribution;
exports.paypalFetch = paypalFetch;
exports.paypalFetchWithRetry = paypalFetchWithRetry;
const partner_1 = require("./partner");
const request_logger_1 = require("./request-logger");
// ---------------------------------------------------------------------------
// Partner attribution (BN code)
// ---------------------------------------------------------------------------
const ATTRIBUTION_HEADER = "PayPal-Partner-Attribution-Id";
/** True for PayPal's own API hosts (`api-m.paypal.com`, the sandbox, …). */
function isPayPalHost(input) {
    try {
        const hostname = new URL(String(input)).hostname.toLowerCase();
        return hostname === "paypal.com" || hostname.endsWith(".paypal.com");
    }
    catch {
        return false;
    }
}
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
function withPartnerAttribution(input, init = {}) {
    if (!isPayPalHost(input))
        return init;
    const headers = init.headers;
    const wanted = ATTRIBUTION_HEADER.toLowerCase();
    if (!headers) {
        return {
            ...init,
            headers: { [ATTRIBUTION_HEADER]: partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID },
        };
    }
    if (typeof Headers !== "undefined" && headers instanceof Headers) {
        if (headers.has(ATTRIBUTION_HEADER))
            return init;
        const next = new Headers(headers);
        next.set(ATTRIBUTION_HEADER, partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID);
        return { ...init, headers: next };
    }
    if (Array.isArray(headers)) {
        if (headers.some((pair) => String(pair?.[0]).toLowerCase() === wanted)) {
            return init;
        }
        return {
            ...init,
            headers: [
                ...headers,
                [ATTRIBUTION_HEADER, partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID],
            ],
        };
    }
    if (Object.keys(headers).some((name) => name.toLowerCase() === wanted)) {
        return init;
    }
    return {
        ...init,
        headers: {
            ...headers,
            [ATTRIBUTION_HEADER]: partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID,
        },
    };
}
exports.PAYPAL_HTTP_TIMEOUT_MS = (() => {
    const v = Number(process.env.PAYPAL_HTTP_TIMEOUT_MS);
    return Number.isFinite(v) && v > 0 ? v : 30_000;
})();
// ---------------------------------------------------------------------------
// Circuit breaker
// ---------------------------------------------------------------------------
const CB_FAILURE_THRESHOLD = 5;
const CB_WINDOW_MS = 30_000;
const CB_HALF_OPEN_MS = 60_000;
const breakers = new Map();
function cbHostKey(input) {
    try {
        return new URL(String(input)).host || "default";
    }
    catch {
        return "default";
    }
}
function getBreaker(host) {
    let b = breakers.get(host);
    if (!b) {
        b = {
            state: "closed",
            failures: [],
            openedAt: 0,
            halfOpenProbeInFlight: false,
        };
        breakers.set(host, b);
    }
    return b;
}
function cbRecordSuccess(host) {
    const b = getBreaker(host);
    b.state = "closed";
    b.failures = [];
    b.halfOpenProbeInFlight = false;
}
function cbRecordFailure(host) {
    const b = getBreaker(host);
    b.halfOpenProbeInFlight = false;
    const now = Date.now();
    b.failures = b.failures.filter((t) => now - t < CB_WINDOW_MS);
    b.failures.push(now);
    if (b.failures.length >= CB_FAILURE_THRESHOLD) {
        b.state = "open";
        b.openedAt = now;
        console.warn(`[PayPal] circuit breaker OPEN for ${host} after ${CB_FAILURE_THRESHOLD} failures in ${CB_WINDOW_MS / 1000}s`);
    }
}
function cbAllowRequest(host) {
    const b = getBreaker(host);
    if (b.state === "closed")
        return true;
    if (b.state === "open") {
        if (Date.now() - b.openedAt >= CB_HALF_OPEN_MS) {
            b.state = "half-open";
            b.halfOpenProbeInFlight = true;
            return true;
        }
        return false;
    }
    // half-open: allow only one probe at a time
    if (b.halfOpenProbeInFlight)
        return false;
    b.halfOpenProbeInFlight = true;
    return true;
}
class CircuitOpenError extends Error {
    constructor() {
        super("PayPal circuit breaker is open — API calls are temporarily blocked after repeated failures. Will retry automatically.");
        this.name = "CircuitOpenError";
    }
}
exports.CircuitOpenError = CircuitOpenError;
// ---------------------------------------------------------------------------
// Core fetch with timeout + circuit breaker
// ---------------------------------------------------------------------------
/**
 * `fetch` with a default timeout (`PAYPAL_HTTP_TIMEOUT_MS`) and a per-host
 * circuit breaker. 5xx responses and network/timeout errors count as failures;
 * once the breaker opens, calls to that host reject immediately with
 * `CircuitOpenError` until the half-open probe succeeds. Requests to PayPal
 * always carry the partner attribution (BN) header: see
 * `withPartnerAttribution`.
 */
function paypalFetch(input, requestInit = {}) {
    const init = withPartnerAttribution(input, requestInit);
    const host = cbHostKey(input);
    if (!cbAllowRequest(host)) {
        return Promise.reject(new CircuitOpenError());
    }
    const logging = (0, request_logger_1.isRequestLoggingEnabled)();
    const startedAt = logging ? Date.now() : 0;
    const fetchPromise = init.signal
        ? fetch(input, init)
        : fetch(input, {
            ...init,
            signal: AbortSignal.timeout(exports.PAYPAL_HTTP_TIMEOUT_MS),
        });
    return fetchPromise.then((res) => {
        if (res.status >= 500) {
            cbRecordFailure(host);
        }
        else {
            cbRecordSuccess(host);
        }
        if (logging) {
            // Read the body off a CLONE so the caller's stream is untouched, and
            // fire-and-forget so logging never delays the response.
            res
                .clone()
                .text()
                .then((responseBody) => (0, request_logger_1.logOutbound)({
                method: String(init.method || "GET").toUpperCase(),
                url: String(input),
                requestHeaders: init.headers,
                requestBody: init.body,
                status: res.status,
                statusText: res.statusText,
                responseHeaders: res.headers,
                responseBody,
                durationMs: Date.now() - startedAt,
            }))
                .catch(() => {
                // best-effort: logging must never affect the payment flow
            });
        }
        return res;
    }, (err) => {
        cbRecordFailure(host);
        if (logging) {
            try {
                (0, request_logger_1.logOutbound)({
                    method: String(init.method || "GET").toUpperCase(),
                    url: String(input),
                    requestHeaders: init.headers,
                    requestBody: init.body,
                    durationMs: Date.now() - startedAt,
                    error: err,
                });
            }
            catch {
                // best-effort only
            }
        }
        throw err;
    });
}
// ---------------------------------------------------------------------------
// Retry wrapper for critical payment operations (capture, refund)
// ---------------------------------------------------------------------------
const MAX_RETRIES = 2;
const BASE_DELAY_MS = 500;
function jitteredDelay(attempt) {
    const base = BASE_DELAY_MS * Math.pow(2, attempt);
    return base + Math.random() * base;
}
function isRetryable(err) {
    // An open breaker stays open for CB_HALF_OPEN_MS (60s); all retry attempts
    // finish within a few seconds, so retrying it is pure wasted latency.
    if (err instanceof CircuitOpenError)
        return false;
    if (err instanceof Error) {
        if (err.name === "TimeoutError" || err.name === "AbortError")
            return true;
        // Node's fetch surfaces network failures (DNS, ECONNRESET, socket hangup)
        // as `TypeError: fetch failed` — exactly the transient class retries are
        // for. The request never reached PayPal (or died mid-flight), and the
        // PayPal-Request-Id makes the replay safe.
        if (err instanceof TypeError)
            return true;
        const code = err.code;
        if (code === "ECONNRESET" ||
            code === "ECONNREFUSED" ||
            code === "ETIMEDOUT" ||
            code === "EAI_AGAIN" ||
            code === "UND_ERR_SOCKET") {
            return true;
        }
    }
    return false;
}
function isRetryableStatus(status) {
    return status >= 500 || status === 429;
}
/**
 * `paypalFetch` with bounded exponential-backoff retries on 5xx/429, timeouts,
 * and an open circuit. Only use for calls that are idempotent on PayPal's side
 * (i.e. carry a `PayPal-Request-Id`) — otherwise a retry can double-charge.
 */
async function paypalFetchWithRetry(input, init = {}) {
    let lastError;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
            const res = await paypalFetch(input, init);
            if (isRetryableStatus(res.status) && attempt < MAX_RETRIES) {
                // Drain the discarded body so the underlying socket is released back
                // to the pool instead of leaking while we retry.
                try {
                    await res.body?.cancel();
                }
                catch {
                    // best-effort cleanup only
                }
                const delay = jitteredDelay(attempt);
                await new Promise((r) => setTimeout(r, delay));
                continue;
            }
            return res;
        }
        catch (err) {
            lastError = err;
            if (!isRetryable(err) || attempt >= MAX_RETRIES)
                throw err;
            const delay = jitteredDelay(attempt);
            await new Promise((r) => setTimeout(r, delay));
        }
    }
    throw lastError;
}
//# sourceMappingURL=paypal-fetch.js.map