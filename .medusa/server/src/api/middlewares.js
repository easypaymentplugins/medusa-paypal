"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = require("@medusajs/framework/http");
const rate_limit_1 = require("./utils/rate-limit");
const request_logger_1 = require("./utils/request-logger");
exports.default = (0, http_1.defineMiddlewares)({
    routes: [
        // Opt-in request/response logging for the plugin's API routes. One catch-all
        // per namespace is enough — every /store/paypal/*, /admin/paypal/* and
        // /hooks/paypal/* request matches its namespace entry, and the logger
        // de-dupes per request so overlapping matchers can't double-log. It is a
        // pass-through unless logging is enabled in settings.
        {
            matcher: "/store/paypal/*",
            middlewares: [(0, request_logger_1.createInboundLogger)()],
        },
        {
            matcher: "/store/paypal-complete",
            middlewares: [(0, request_logger_1.createInboundLogger)()],
        },
        {
            matcher: "/admin/paypal/*",
            middlewares: [(0, request_logger_1.createInboundLogger)()],
        },
        {
            matcher: "/hooks/paypal/*",
            middlewares: [(0, request_logger_1.createInboundLogger)()],
        },
        {
            // Keep the exact bytes PayPal signed (`req.rawBody`) so webhook signature
            // verification hashes the original payload, not a re-serialized copy. The
            // "/store/paypal/*" logger catch-all above sets no bodyParser options, so
            // it doesn't override this one.
            // Rate-limited (opt-in, like the store routes): every unauthenticated
            // POST here costs a DB dedup read plus an outbound PayPal
            // verify-webhook-signature call, and a flood of garbage requests could
            // trip the shared circuit breaker for legitimate verifications.
            matcher: "/store/paypal/webhook",
            method: ["POST"],
            bodyParser: { preserveRawBody: true },
            middlewares: [
                (0, rate_limit_1.createRateLimiter)("webhook", {
                    maxEnvVar: "PAYPAL_WEBHOOK_RATE_LIMIT_MAX",
                    windowEnvVar: "PAYPAL_WEBHOOK_RATE_LIMIT_WINDOW_MS",
                }),
            ],
        },
        {
            // Same raw-body requirement for the /hooks mirror of the webhook route —
            // the path external PayPal deliveries actually reach, since Medusa's
            // publishable-key middleware blocks unauthenticated POSTs to /store/*.
            matcher: "/hooks/paypal/webhook",
            method: ["POST"],
            bodyParser: { preserveRawBody: true },
            middlewares: [
                (0, rate_limit_1.createRateLimiter)("webhook-hooks", {
                    maxEnvVar: "PAYPAL_WEBHOOK_RATE_LIMIT_MAX",
                    windowEnvVar: "PAYPAL_WEBHOOK_RATE_LIMIT_WINDOW_MS",
                }),
            ],
        },
        {
            // Rate-limit the order-creating route: unauthenticated by necessity, so
            // cap how fast one client can spin up PayPal orders on the merchant
            // account. Each createRateLimiter() call builds its own counter at boot.
            matcher: "/store/paypal/create-order",
            method: ["POST"],
            middlewares: [(0, rate_limit_1.createRateLimiter)("create-order")],
        },
        {
            matcher: "/store/paypal/capture-order",
            method: ["POST"],
            middlewares: [(0, rate_limit_1.createRateLimiter)("capture-order")],
        },
        {
            matcher: "/store/paypal-complete",
            method: ["POST"],
            middlewares: [(0, rate_limit_1.createRateLimiter)("paypal-complete")],
        },
        {
            // The config route is unauthenticated and (when card payments are on)
            // mints a client token — cached now, but still worth capping so an
            // anonymous flood can't hammer the DB/settings reads behind it.
            matcher: "/store/paypal/config",
            method: ["GET"],
            middlewares: [(0, rate_limit_1.createRateLimiter)("config")],
        },
    ],
});
//# sourceMappingURL=middlewares.js.map