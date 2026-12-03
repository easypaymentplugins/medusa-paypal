/**
 * Fully-qualified Medusa payment-provider ids for the two PayPal providers
 * (`pp_<module-key>_<provider identifier>`), as they appear on payment
 * sessions and in region configuration.
 */
export declare const PAYPAL_WALLET_PROVIDER_ID: "pp_paypal_paypal";
export declare const PAYPAL_CARD_PROVIDER_ID: "pp_paypal_card_paypal_card";
export declare const PAYPAL_PROVIDER_IDS: readonly ["pp_paypal_paypal", "pp_paypal_card_paypal_card"];
export type PayPalProviderId = (typeof PAYPAL_PROVIDER_IDS)[number];
/** Whether a payment session's `provider_id` belongs to this plugin. */
export declare const isPayPalProviderId: (providerId?: string | null) => providerId is PayPalProviderId;
//# sourceMappingURL=provider-ids.d.ts.map