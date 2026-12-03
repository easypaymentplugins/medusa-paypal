import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * POST /store/paypal-complete — finalize a cart after the buyer's PayPal
 * payment was captured/authorized.
 *
 * Authorizes the PayPal payment session (which re-verifies the payment against
 * PayPal) and then runs the core complete-cart workflow. A cart completed by a
 * concurrent request (e.g. the webhook safety net) is reported as success.
 */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map