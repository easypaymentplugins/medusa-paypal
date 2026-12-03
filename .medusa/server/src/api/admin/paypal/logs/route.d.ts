import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * GET /admin/paypal/logs
 *   → { enabled, files: [{ name, size, modified }] }
 *
 * GET /admin/paypal/logs?file=<name>&download=1  (file optional → newest)
 *   → the raw log file as a text/plain attachment, for sending to PayPal.
 */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map