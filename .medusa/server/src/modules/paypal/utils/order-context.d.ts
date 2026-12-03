/**
 * Pieces of the Create Order payload (`POST /v2/checkout/orders`) that are
 * worth testing on their own: the PayPal landing page and the shipping
 * address sent with `shipping_preference: SET_PROVIDED_ADDRESS`.
 */
export type PayPalLandingPage = "LOGIN" | "GUEST_CHECKOUT";
/**
 * `payment_source.paypal.experience_context.landing_page` for the admin
 * "Landing Page" setting.
 *
 * `LOGIN` is the default PayPal's partner review asks for. A stored
 * "no_preference" (the admin default before 1.3.9) is treated as `LOGIN` too.
 * "billing" selects PayPal's guest (card) checkout page, which
 * `experience_context` calls `GUEST_CHECKOUT` — `BILLING` was its name in the
 * deprecated `application_context`.
 */
export declare function resolveLandingPage(setting: unknown): PayPalLandingPage;
export type CartShippingAddress = {
    first_name?: string | null;
    last_name?: string | null;
    address_1?: string | null;
    address_2?: string | null;
    city?: string | null;
    province?: string | null;
    postal_code?: string | null;
    country_code?: string | null;
};
export type PayPalShipping = {
    name?: {
        full_name: string;
    };
    address: {
        address_line_1: string;
        address_line_2?: string;
        admin_area_2?: string;
        admin_area_1?: string;
        postal_code: string;
        country_code: string;
    };
};
/**
 * The cart's shipping address as a PayPal `purchase_units[].shipping` object,
 * or null when the cart has no address PayPal would accept (it rejects an
 * address without a street line, postal code or two-letter country).
 */
export declare function buildPayPalShipping(addr: CartShippingAddress | null | undefined): PayPalShipping | null;
/** True when two PayPal shipping objects describe the same recipient/address. */
export declare function sameShipping(a: unknown, b: unknown): boolean;
/**
 * Short stable fingerprint of a shipping object, for the PayPal-Request-Id:
 * PayPal replays the stored response for a repeated request id, so an order
 * for the same cart and amount but a different address needs a different id.
 */
export declare function shippingFingerprint(shipping: unknown): string;
/**
 * Whether PayPal rejected a Create Order request because of the shipping
 * address we sent (so the order can be retried without it instead of failing
 * the checkout).
 */
export declare function isShippingAddressRejection(status: number, responseText: string): boolean;
//# sourceMappingURL=order-context.d.ts.map