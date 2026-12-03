import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * POST /store/paypal/webhook (also mounted at /hooks/paypal/webhook).
 *
 * Validate → dedupe by transmission id → verify signature → persist as
 * "processing" → dedupe by event id → hand off to the async subscriber and
 * acknowledge immediately. All heavy work happens off the request path.
 */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map