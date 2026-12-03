import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * GET /admin/paypal/status[?environment=sandbox|live] — connection status.
 * Read-only: never triggers the seller-profile backfill.
 */
export declare function GET(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map