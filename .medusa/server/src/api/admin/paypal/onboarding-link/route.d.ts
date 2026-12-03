import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * POST /admin/paypal/onboarding-link — mint a partner onboarding URL.
 *
 * The seller email is taken from the authenticated admin user when possible so
 * PayPal pre-fills it; `body.email` is only a fallback.
 */
export declare function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
export declare function GET(_req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map