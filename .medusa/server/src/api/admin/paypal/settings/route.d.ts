import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/** GET /admin/paypal/settings — the full settings singleton. */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
/** POST /admin/paypal/settings — deep-merge the allowed sections of the body. */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map