type CurrencyCheck = {
    currency: string;
    overrideCurrency?: string;
    supported: boolean;
    errors: string[];
};
/** Trim + upper-case an ISO 4217 code, substituting `fallback` when blank. */
export declare function normalizeCurrencyCode(code?: string, fallback?: string): string;
/**
 * Resolve the merchant's currency configuration.
 *
 * - `fallback` is only used when the cart has no currency of its own. It comes
 *   from `api_details.currency_code`, then `PAYPAL_CURRENCY`, then `EUR`.
 * - `override` restricts PayPal to a single currency. It is set only when the
 *   merchant explicitly opts in with `api_details.restrict_to_currency` or
 *   `PAYPAL_RESTRICT_CURRENCY=true`; otherwise every PayPal-supported cart
 *   currency is accepted. Older versions persisted `currency_code: "EUR"` on
 *   first boot, so a stored code alone must never act as a restriction.
 */
export declare function resolvePayPalCurrencyConfig(apiDetails?: Record<string, unknown> | null): {
    fallback: string;
    override?: string;
};
/** Whether PayPal accepts orders in this currency. */
export declare function isPayPalCurrencySupported(currencyCode: string): boolean;
/**
 * Check a cart currency against PayPal support and, when configured, the
 * merchant's PayPal currency override. Returns every problem found so the
 * storefront can show an actionable message rather than a bare failure.
 */
export declare function getPayPalCurrencyCompatibility(input: {
    currencyCode?: string;
    paypalCurrencyOverride?: string;
}): CurrencyCheck;
/** `getPayPalCurrencyCompatibility`, but throws when incompatible. */
export declare function assertPayPalCurrencySupported(input: {
    currencyCode?: string;
    paypalCurrencyOverride?: string;
}): CurrencyCheck;
/** The supported currency codes as an array (for API responses). */
export declare function getPayPalSupportedCurrencies(): string[];
export {};
//# sourceMappingURL=currencies.d.ts.map