"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PARTNER_SELLER_NONCE = void 0;
exports.getPayPalConfig = getPayPalConfig;
const partner_1 = require("../utils/partner");
/**
 * The seller nonce the hosted partner service (`partnerServiceUrl`) embeds in
 * every partner-referral it creates. The onboarding token exchange sends it as
 * the PKCE `code_verifier`, so it MUST equal the value the referral was minted
 * with — the link request does not send a nonce, so a locally generated one
 * makes every exchange fail with invalid_grant. It is not a secret: the
 * single-use authCode and sharedId are what protect the exchange.
 * Only override PAYPAL_SELLER_NONCE together with your own partner service.
 */
exports.PARTNER_SELLER_NONCE = "a1233wtergfsdt4365tzrshgfbaewa36AGa1233wtergfsdt4365tzrshgfbaewa36AG";
const STATIC_CFG = {
    partnerServiceUrl: "https://mbjtechnolabs.com/medusa-seller-onboarding/seller-onboarding.php?from=medusa",
    partnerJsUrl: "https://www.paypal.com/webapps/merchantboarding/js/lib/lightbox/partner.js",
    backendUrl: "http://localhost:9000",
    sellerNonce: exports.PARTNER_SELLER_NONCE,
    bnCode: partner_1.PAYPAL_PARTNER_ATTRIBUTION_ID,
    partnerMerchantIdSandbox: "K6QLN2LPGQRHL",
    partnerMerchantIdLive: "GT5R877JNBPLL",
    alertWebhookUrls: [],
};
/** Resolve the module configuration from the environment. */
function getPayPalConfig() {
    const backendUrl = process.env.MEDUSA_BACKEND_URL || STATIC_CFG.backendUrl;
    const partnerServiceUrl = process.env.PAYPAL_PARTNER_SERVICE_URL || STATIC_CFG.partnerServiceUrl;
    return {
        ...STATIC_CFG,
        partnerServiceUrl,
        backendUrl,
        sellerNonce: process.env.PAYPAL_SELLER_NONCE || STATIC_CFG.sellerNonce,
        partnerMerchantIdSandbox: process.env.PAYPAL_PARTNER_MERCHANT_ID_SANDBOX ||
            STATIC_CFG.partnerMerchantIdSandbox,
        partnerMerchantIdLive: process.env.PAYPAL_PARTNER_MERCHANT_ID_LIVE ||
            STATIC_CFG.partnerMerchantIdLive,
        alertWebhookUrls: (process.env.PAYPAL_ALERT_WEBHOOK_URLS || "")
            .split(",")
            .map((url) => url.trim())
            .filter(Boolean) || STATIC_CFG.alertWebhookUrls,
    };
}
//# sourceMappingURL=config.js.map