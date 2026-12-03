import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
/**
 * POST /store/paypal/create-order — create (or reuse) the PayPal order for a
 * cart and store its id on the cart's PayPal payment session.
 *
 * Returns `{ id }` — the PayPal order id the storefront hands to the JS SDK.
 * Line items and an amount breakdown are sent when `sendItemDetails` is on,
 * with rounding drift reconciled so PayPal's strict total checks pass. The
 * shipping address the buyer entered at checkout is sent with
 * `shipping_preference: SET_PROVIDED_ADDRESS` unless `sendShippingAddress` is
 * turned off.
 */
export declare function POST(req: MedusaRequest, res: MedusaResponse): Promise<MedusaResponse>;
//# sourceMappingURL=route.d.ts.map