/**
 * Fully-qualified Medusa payment-provider ids for the two PayPal providers
 * (`pp_<module-key>_<provider identifier>`), as they appear on payment
 * sessions and in region configuration.
 */
export const PAYPAL_WALLET_PROVIDER_ID = "pp_paypal_paypal" as const
export const PAYPAL_CARD_PROVIDER_ID = "pp_paypal_card_paypal_card" as const

export const PAYPAL_PROVIDER_IDS = [
  PAYPAL_WALLET_PROVIDER_ID,
  PAYPAL_CARD_PROVIDER_ID,
] as const

export type PayPalProviderId = (typeof PAYPAL_PROVIDER_IDS)[number]

/** Whether a payment session's `provider_id` belongs to this plugin. */
export const isPayPalProviderId = (
  providerId?: string | null
): providerId is PayPalProviderId => {
  if (!providerId) return false

  return PAYPAL_PROVIDER_IDS.includes(providerId as PayPalProviderId)
}
