/**
 * PayPal Partner Attribution Id (BN code) for this integration.
 *
 * Centralized here so the value lives in exactly one place instead of being
 * re-declared across the providers, credential resolver, and store routes.
 * Sent as the `PayPal-Partner-Attribution-Id` header on outbound PayPal calls.
 */
// "MBJ_Medusa_SI" is the Medusa-platform BN code PayPal assigned on 2026-10-06
// (replacing "MBJTechnolabs_SI_SPB"); PayPal verifies it on sandbox
// transactions, so changing it requires re-verification with the partner team.
export const PAYPAL_PARTNER_ATTRIBUTION_ID = "MBJ_Medusa_SI"
