"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInboundLogger = createInboundLogger;
const request_logger_1 = require("../../modules/paypal/utils/request-logger");
/**
 * Inbound request/response logger for the plugin's own API routes.
 *
 * Opt-in: a pass-through unless logging is enabled (admin setting or the
 * `PAYPAL_REQUEST_LOG` env var). Captures the request body and the response
 * payload by wrapping `res.json` / `res.send`, then appends one entry to the
 * shared PayPal request log. Redaction of secrets happens in the logger.
 */
function createInboundLogger() {
    return function inboundLogger(req, res, next) {
        if (!(0, request_logger_1.isRequestLoggingEnabled)()) {
            return next();
        }
        // Several route entries can match one request (e.g. the webhook raw-body
        // entry AND the /store/paypal catch-all). Guard so we log it only once.
        const reqAny = req;
        if (reqAny.__paypalLogged) {
            return next();
        }
        reqAny.__paypalLogged = true;
        const startedAt = Date.now();
        let responseBody;
        let captured = false;
        const origJson = res.json.bind(res);
        const origSend = res.send.bind(res);
        res.json = ((body) => {
            if (!captured) {
                responseBody = body;
                captured = true;
            }
            return origJson(body);
        });
        res.send = ((body) => {
            if (!captured) {
                responseBody = body;
                captured = true;
            }
            return origSend(body);
        });
        const flush = () => {
            try {
                (0, request_logger_1.logInbound)({
                    method: req.method,
                    // Path only: `originalUrl` carries the query string, which the
                    // logger appends itself from `query` (it used to appear twice).
                    path: String(req.baseUrl
                        ? `${req.baseUrl}${req.path || ""}`
                        : req.originalUrl || req.path || req.url || "").split("?")[0],
                    query: req.query,
                    requestHeaders: req.headers,
                    requestBody: req.body,
                    status: res.statusCode,
                    responseBody,
                    durationMs: Date.now() - startedAt,
                });
            }
            catch {
                // logging must never break the request
            }
        };
        // `finish` fires once the response is fully flushed, for every response
        // path (json, send, raw end, errors) — a single reliable hook.
        res.once("finish", flush);
        return next();
    };
}
//# sourceMappingURL=request-logger.js.map