/**
 * The seller nonce the hosted partner service (`partnerServiceUrl`) embeds in
 * every partner-referral it creates. The onboarding token exchange sends it as
 * the PKCE `code_verifier`, so it MUST equal the value the referral was minted
 * with — the link request does not send a nonce, so a locally generated one
 * makes every exchange fail with invalid_grant. It is not a secret: the
 * single-use authCode and sharedId are what protect the exchange.
 * Only override PAYPAL_SELLER_NONCE together with your own partner service.
 */
export declare const PARTNER_SELLER_NONCE = "a1233wtergfsdt4365tzrshgfbaewa36AGa1233wtergfsdt4365tzrshgfbaewa36AG";
/** Partner-level configuration, resolved from env vars with built-in defaults. */
export type PayPalModuleConfig = {
    partnerServiceUrl: string;
    partnerJsUrl: string;
    backendUrl: string;
    sellerNonce: string;
    bnCode?: string;
    partnerMerchantIdSandbox: string;
    partnerMerchantIdLive: string;
    alertWebhookUrls?: string[];
};
/** Resolve the module configuration from the environment. */
export declare function getPayPalConfig(): PayPalModuleConfig;
//# sourceMappingURL=config.d.ts.map