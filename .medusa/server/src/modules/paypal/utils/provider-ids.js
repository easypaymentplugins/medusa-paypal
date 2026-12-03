"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPayPalProviderId = exports.PAYPAL_PROVIDER_IDS = exports.PAYPAL_CARD_PROVIDER_ID = exports.PAYPAL_WALLET_PROVIDER_ID = void 0;
/**
 * Fully-qualified Medusa payment-provider ids for the two PayPal providers
 * (`pp_<module-key>_<provider identifier>`), as they appear on payment
 * sessions and in region configuration.
 */
exports.PAYPAL_WALLET_PROVIDER_ID = "pp_paypal_paypal";
exports.PAYPAL_CARD_PROVIDER_ID = "pp_paypal_card_paypal_card";
exports.PAYPAL_PROVIDER_IDS = [
    exports.PAYPAL_WALLET_PROVIDER_ID,
    exports.PAYPAL_CARD_PROVIDER_ID,
];
/** Whether a payment session's `provider_id` belongs to this plugin. */
const isPayPalProviderId = (providerId) => {
    if (!providerId)
        return false;
    return exports.PAYPAL_PROVIDER_IDS.includes(providerId);
};
exports.isPayPalProviderId = isPayPalProviderId;
//# sourceMappingURL=provider-ids.js.map