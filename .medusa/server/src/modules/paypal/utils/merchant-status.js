"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.PAYMENTS_NOT_RECEIVABLE_MESSAGE = exports.EMAIL_NOT_CONFIRMED_MESSAGE = void 0;
exports.evaluateMerchantStatus = evaluateMerchantStatus;
exports.EMAIL_NOT_CONFIRMED_MESSAGE = "Attention: Please confirm your email address on https://www.paypal.com/businessprofile/settings in order to receive payments! You currently cannot receive payments.";
exports.PAYMENTS_NOT_RECEIVABLE_MESSAGE = "Attention: You currently cannot receive payments due to restriction on your PayPal account. Please reach out to PayPal Customer Support or connect to https://www.paypal.com for more information.";
function upper(value) {
    const text = String(value ?? "")
        .trim()
        .toUpperCase();
    return text || null;
}
function findByName(list, name) {
    if (!Array.isArray(list))
        return null;
    const match = list.find((entry) => entry && typeof entry === "object" && upper(entry.name) === name);
    return match || null;
}
function featureStatus(details, productName, capabilityName) {
    const vetting = upper(findByName(details.products, productName)?.vetting_status);
    const capability = upper(findByName(details.capabilities, capabilityName)?.status);
    return {
        enabled: vetting === "SUBSCRIBED" && capability === "ACTIVE",
        vetting_status: vetting,
        capability_status: capability,
    };
}
/** Merchant-facing explanation for a feature that is not enabled. */
function notEnabledMessage(label, status) {
    switch (status.vetting_status) {
        case null:
            return `${label} are not enabled on your PayPal account. Please connect your PayPal account again to apply, or contact PayPal Customer Support.`;
        case "NEED_MORE_DATA":
            return `${label} are not enabled yet: PayPal needs more information from you. Please log in to your PayPal account and provide the requested details.`;
        case "IN_REVIEW":
        case "PENDING":
            return `${label} are not enabled yet: PayPal is still reviewing your application. This can take a few days; you do not need to do anything for now.`;
        case "DENIED":
            return `${label} are not available: PayPal declined your application. Please contact PayPal Customer Support for more information.`;
        case "SUBSCRIBED":
            return `${label} are approved on your PayPal account but not active yet (status: ${status.capability_status || "not available"}). Please check your PayPal account for pending actions, or contact PayPal Customer Support.`;
        default:
            return `${label} are not enabled on your PayPal account (status: ${status.vetting_status}). Please check your PayPal account, or contact PayPal Customer Support.`;
    }
}
/** Evaluate a merchant-integrations response. Never throws. */
function evaluateMerchantStatus(input) {
    const details = input && typeof input === "object" ? input : {};
    const paymentsReceivable = typeof details.payments_receivable === "boolean"
        ? details.payments_receivable
        : null;
    const emailConfirmed = typeof details.primary_email_confirmed === "boolean"
        ? details.primary_email_confirmed
        : null;
    const paypalPayments = featureStatus(details, "PPCP_STANDARD", "PAY_WITH_PAYPAL");
    const cardPayments = featureStatus(details, "PPCP_CUSTOM", "CUSTOM_CARD_PROCESSING");
    const notices = [];
    if (emailConfirmed === false) {
        notices.push({
            code: "email_not_confirmed",
            level: "error",
            message: exports.EMAIL_NOT_CONFIRMED_MESSAGE,
        });
    }
    if (paymentsReceivable === false) {
        notices.push({
            code: "payments_not_receivable",
            level: "error",
            message: exports.PAYMENTS_NOT_RECEIVABLE_MESSAGE,
        });
    }
    if (!paypalPayments.enabled) {
        notices.push({
            code: "paypal_payments_not_enabled",
            level: "error",
            message: notEnabledMessage("PayPal payments", paypalPayments),
        });
    }
    if (!cardPayments.enabled) {
        notices.push({
            code: "card_payments_not_enabled",
            // Cards are an optional extra on top of PayPal payments.
            level: "warning",
            message: notEnabledMessage("Advanced Credit and Debit Card payments", cardPayments),
        });
    }
    return {
        merchant_id: String(details.merchant_id || "").trim() || null,
        payments_receivable: paymentsReceivable,
        primary_email_confirmed: emailConfirmed,
        paypal_payments: paypalPayments,
        card_payments: cardPayments,
        notices,
    };
}
//# sourceMappingURL=merchant-status.js.map