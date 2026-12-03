"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCurrencyCode = normalizeCurrencyCode;
exports.resolvePayPalCurrencyConfig = resolvePayPalCurrencyConfig;
exports.isPayPalCurrencySupported = isPayPalCurrencySupported;
exports.getPayPalCurrencyCompatibility = getPayPalCurrencyCompatibility;
exports.assertPayPalCurrencySupported = assertPayPalCurrencySupported;
exports.getPayPalSupportedCurrencies = getPayPalSupportedCurrencies;
/**
 * Currencies accepted by the PayPal Orders API.
 * See https://developer.paypal.com/api/rest/reference/currency-codes/
 */
const PAYPAL_SUPPORTED_CURRENCIES = new Set([
    "AUD",
    "BRL",
    "CAD",
    "CHF",
    "CZK",
    "DKK",
    "EUR",
    "GBP",
    "HKD",
    "HUF",
    "ILS",
    "JPY",
    "MXN",
    "MYR",
    "NOK",
    "NZD",
    "PHP",
    "PLN",
    "SEK",
    "SGD",
    "THB",
    "TWD",
    "USD",
]);
/** Trim + upper-case an ISO 4217 code, substituting `fallback` when blank. */
function normalizeCurrencyCode(code, fallback = "EUR") {
    const trimmed = String(code || "").trim();
    return (trimmed || fallback).toUpperCase();
}
function isTruthyFlag(value) {
    if (value === true)
        return true;
    if (typeof value !== "string")
        return false;
    return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}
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
function resolvePayPalCurrencyConfig(apiDetails) {
    const stored = typeof apiDetails?.currency_code === "string"
        ? apiDetails.currency_code.trim()
        : "";
    const env = (process.env.PAYPAL_CURRENCY || "").trim();
    const fallback = normalizeCurrencyCode(stored || env || "EUR");
    const restrict = isTruthyFlag(apiDetails?.restrict_to_currency) ||
        isTruthyFlag(process.env.PAYPAL_RESTRICT_CURRENCY);
    return restrict ? { fallback, override: fallback } : { fallback };
}
/** Whether PayPal accepts orders in this currency. */
function isPayPalCurrencySupported(currencyCode) {
    return PAYPAL_SUPPORTED_CURRENCIES.has(normalizeCurrencyCode(currencyCode));
}
/**
 * Check a cart currency against PayPal support and, when configured, the
 * merchant's PayPal currency override. Returns every problem found so the
 * storefront can show an actionable message rather than a bare failure.
 */
function getPayPalCurrencyCompatibility(input) {
    const currency = normalizeCurrencyCode(input.currencyCode);
    const overrideCurrency = input.paypalCurrencyOverride
        ? normalizeCurrencyCode(input.paypalCurrencyOverride)
        : undefined;
    const errors = [];
    if (!isPayPalCurrencySupported(currency)) {
        errors.push(`PayPal does not support currency "${currency}".`);
    }
    if (overrideCurrency && overrideCurrency !== currency) {
        errors.push(`PayPal is configured for "${overrideCurrency}", but the store cart uses "${currency}".`);
    }
    return {
        currency,
        overrideCurrency,
        supported: errors.length === 0,
        errors,
    };
}
/** `getPayPalCurrencyCompatibility`, but throws when incompatible. */
function assertPayPalCurrencySupported(input) {
    const result = getPayPalCurrencyCompatibility(input);
    if (!result.supported) {
        throw new Error(result.errors.join(" "));
    }
    return result;
}
/** The supported currency codes as an array (for API responses). */
function getPayPalSupportedCurrencies() {
    return Array.from(PAYPAL_SUPPORTED_CURRENCIES.values());
}
//# sourceMappingURL=currencies.js.map