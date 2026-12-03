import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * GET /store/paypal/config[?cart_id=…] — everything the storefront needs to
 * render PayPal: client id, environment, currency compatibility, button
 * styling, and (when card payments are enabled) a browser `client_token`.
 */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map