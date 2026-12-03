import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * GET /admin/paypal/merchant-status[?environment=sandbox|live][&refresh=1]
 *
 * Whether the connected seller can receive payments, per PayPal's seller
 * onboarding status: confirmed email, payments receivable, PayPal payments and
 * Advanced Card payments — plus the notices to show the merchant when a check
 * fails. Cached for a few minutes; `refresh=1` forces a new lookup.
 */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map