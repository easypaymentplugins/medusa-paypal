import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/** GET /admin/paypal/environment — the active environment (`sandbox` | `live`). */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
/** POST /admin/paypal/environment — switch environment and return the new status. */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map