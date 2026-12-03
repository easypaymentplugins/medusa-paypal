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

export type MerchantNoticeLevel = "error" | "warning"

export type MerchantNotice = {
  code:
    | "email_not_confirmed"
    | "payments_not_receivable"
    | "paypal_payments_not_enabled"
    | "card_payments_not_enabled"
  level: MerchantNoticeLevel
  message: string
}

export type MerchantFeatureStatus = {
  enabled: boolean
  /** `products[name].vetting_status`, or null when the product is absent. */
  vetting_status: string | null
  /** `capabilities[name].status`, or null when the capability is absent. */
  capability_status: string | null
}

export type MerchantStatus = {
  merchant_id: string | null
  payments_receivable: boolean | null
  primary_email_confirmed: boolean | null
  paypal_payments: MerchantFeatureStatus
  card_payments: MerchantFeatureStatus
  notices: MerchantNotice[]
}

/** What `PayPalModuleService.getMerchantStatus()` reports to the admin. */
export type MerchantStatusReport =
  | ({
      environment: string
      available: true
      checked_at: string
    } & MerchantStatus)
  | {
      environment: string
      available: false
      reason:
        | "not_connected"
        | "merchant_id_unknown"
        | "inactive_environment"
        | "lookup_failed"
      message?: string
      notices: MerchantNotice[]
    }

export const EMAIL_NOT_CONFIRMED_MESSAGE =
  "Attention: Please confirm your email address on https://www.paypal.com/businessprofile/settings in order to receive payments! You currently cannot receive payments."

export const PAYMENTS_NOT_RECEIVABLE_MESSAGE =
  "Attention: You currently cannot receive payments due to restriction on your PayPal account. Please reach out to PayPal Customer Support or connect to https://www.paypal.com for more information."

function upper(value: unknown): string | null {
  const text = String(value ?? "")
    .trim()
    .toUpperCase()
  return text || null
}

function findByName(list: unknown, name: string): Record<string, any> | null {
  if (!Array.isArray(list)) return null
  const match = list.find(
    (entry) => entry && typeof entry === "object" && upper(entry.name) === name
  )
  return (match as Record<string, any>) || null
}

function featureStatus(
  details: Record<string, any>,
  productName: string,
  capabilityName: string
): MerchantFeatureStatus {
  const vetting = upper(
    findByName(details.products, productName)?.vetting_status
  )
  const capability = upper(
    findByName(details.capabilities, capabilityName)?.status
  )
  return {
    enabled: vetting === "SUBSCRIBED" && capability === "ACTIVE",
    vetting_status: vetting,
    capability_status: capability,
  }
}

/** Merchant-facing explanation for a feature that is not enabled. */
function notEnabledMessage(label: string, status: MerchantFeatureStatus) {
  switch (status.vetting_status) {
    case null:
      return `${label} are not enabled on your PayPal account. Please connect your PayPal account again to apply, or contact PayPal Customer Support.`
    case "NEED_MORE_DATA":
      return `${label} are not enabled yet: PayPal needs more information from you. Please log in to your PayPal account and provide the requested details.`
    case "IN_REVIEW":
    case "PENDING":
      return `${label} are not enabled yet: PayPal is still reviewing your application. This can take a few days; you do not need to do anything for now.`
    case "DENIED":
      return `${label} are not available: PayPal declined your application. Please contact PayPal Customer Support for more information.`
    case "SUBSCRIBED":
      return `${label} are approved on your PayPal account but not active yet (status: ${
        status.capability_status || "not available"
      }). Please check your PayPal account for pending actions, or contact PayPal Customer Support.`
    default:
      return `${label} are not enabled on your PayPal account (status: ${status.vetting_status}). Please check your PayPal account, or contact PayPal Customer Support.`
  }
}

/** Evaluate a merchant-integrations response. Never throws. */
export function evaluateMerchantStatus(input: unknown): MerchantStatus {
  const details =
    input && typeof input === "object" ? (input as Record<string, any>) : {}

  const paymentsReceivable =
    typeof details.payments_receivable === "boolean"
      ? details.payments_receivable
      : null
  const emailConfirmed =
    typeof details.primary_email_confirmed === "boolean"
      ? details.primary_email_confirmed
      : null

  const paypalPayments = featureStatus(
    details,
    "PPCP_STANDARD",
    "PAY_WITH_PAYPAL"
  )
  const cardPayments = featureStatus(
    details,
    "PPCP_CUSTOM",
    "CUSTOM_CARD_PROCESSING"
  )

  const notices: MerchantNotice[] = []
  if (emailConfirmed === false) {
    notices.push({
      code: "email_not_confirmed",
      level: "error",
      message: EMAIL_NOT_CONFIRMED_MESSAGE,
    })
  }
  if (paymentsReceivable === false) {
    notices.push({
      code: "payments_not_receivable",
      level: "error",
      message: PAYMENTS_NOT_RECEIVABLE_MESSAGE,
    })
  }
  if (!paypalPayments.enabled) {
    notices.push({
      code: "paypal_payments_not_enabled",
      level: "error",
      message: notEnabledMessage("PayPal payments", paypalPayments),
    })
  }
  if (!cardPayments.enabled) {
    notices.push({
      code: "card_payments_not_enabled",
      // Cards are an optional extra on top of PayPal payments.
      level: "warning",
      message: notEnabledMessage(
        "Advanced Credit and Debit Card payments",
        cardPayments
      ),
    })
  }

  return {
    merchant_id: String(details.merchant_id || "").trim() || null,
    payments_receivable: paymentsReceivable,
    primary_email_confirmed: emailConfirmed,
    paypal_payments: paypalPayments,
    card_payments: cardPayments,
    notices,
  }
}
