/**
 * Turn PayPal's seller onboarding status
 * (`GET /v1/customer/partners/{partner-id}/merchant-integrations/{merchant-id}`)
 * into what the admin needs to know: can this seller receive payments, are
 * PayPal payments and Advanced Card payments enabled, and what should the
 * merchant be told when they are not.
 *
 * The checks and the two "Attention" messages are the ones PayPal's partner
 * integration review asks for (2026-11-17).
 */
export type MerchantNoticeLevel = "error" | "warning";
export type MerchantNotice = {
    code: "email_not_confirmed" | "payments_not_receivable" | "paypal_payments_not_enabled" | "card_payments_not_enabled";
    level: MerchantNoticeLevel;
    message: string;
};
export type MerchantFeatureStatus = {
    enabled: boolean;
    /** `products[name].vetting_status`, or null when the product is absent. */
    vetting_status: string | null;
    /** `capabilities[name].status`, or null when the capability is absent. */
    capability_status: string | null;
};
export type MerchantStatus = {
    merchant_id: string | null;
    payments_receivable: boolean | null;
    primary_email_confirmed: boolean | null;
    paypal_payments: MerchantFeatureStatus;
    card_payments: MerchantFeatureStatus;
    notices: MerchantNotice[];
};
/** What `PayPalModuleService.getMerchantStatus()` reports to the admin. */
export type MerchantStatusReport = ({
    environment: string;
    available: true;
    checked_at: string;
} & MerchantStatus) | {
    environment: string;
    available: false;
    reason: "not_connected" | "merchant_id_unknown" | "inactive_environment" | "lookup_failed";
    message?: string;
    notices: MerchantNotice[];
};
export declare const EMAIL_NOT_CONFIRMED_MESSAGE = "Attention: Please confirm your email address on https://www.paypal.com/businessprofile/settings in order to receive payments! You currently cannot receive payments.";
export declare const PAYMENTS_NOT_RECEIVABLE_MESSAGE = "Attention: You currently cannot receive payments due to restriction on your PayPal account. Please reach out to PayPal Customer Support or connect to https://www.paypal.com for more information.";
/** Evaluate a merchant-integrations response. Never throws. */
export declare function evaluateMerchantStatus(input: unknown): MerchantStatus;
//# sourceMappingURL=merchant-status.d.ts.map