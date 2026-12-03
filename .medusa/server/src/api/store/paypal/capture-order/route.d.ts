import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * POST /store/paypal/capture-order — capture (or, for authorize-intent
 * merchants, authorize) the PayPal order the buyer just approved.
 *
 * Fail-closed: the supplied `order_id` must equal the id create-order stored
 * on this cart's session, and only a COMPLETED capture is reported as success.
 * Responds `{ capture }` or `{ authorization }` with the raw PayPal resource.
 */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map