import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * Inbound request/response logger for the plugin's own API routes.
 *
 * Opt-in: a pass-through unless logging is enabled (admin setting or the
 * `PAYPAL_REQUEST_LOG` env var). Captures the request body and the response
 * payload by wrapping `res.json` / `res.send`, then appends one entry to the
 * shared PayPal request log. Redaction of secrets happens in the logger.
 */
export declare function createInboundLogger(): (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => void;
//# sourceMappingURL=request-logger.d.ts.map