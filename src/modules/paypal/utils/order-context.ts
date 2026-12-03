import { createHash } from "crypto"

/**
 * Pieces of the Create Order payload (`POST /v2/checkout/orders`) that are
 * worth testing on their own: the PayPal landing page and the shipping
 * address sent with `shipping_preference: SET_PROVIDED_ADDRESS`.
 */

export type PayPalLandingPage = "LOGIN" | "GUEST_CHECKOUT"

/**
 * `payment_source.paypal.experience_context.landing_page` for the admin
 * "Landing Page" setting.
 *
 * `LOGIN` is the default PayPal's partner review asks for. A stored
 * "no_preference" (the admin default before 1.3.9) is treated as `LOGIN` too.
 * "billing" selects PayPal's guest (card) checkout page, which
 * `experience_context` calls `GUEST_CHECKOUT` — `BILLING` was its name in the
 * deprecated `application_context`.
 */
export function resolveLandingPage(setting: unknown): PayPalLandingPage {
  const value = String(setting ?? "")
    .trim()
    .toLowerCase()
  return value === "billing" || value === "guest_checkout"
    ? "GUEST_CHECKOUT"
    : "LOGIN"
}

export type CartShippingAddress = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

export type PayPalShipping = {
  name?: { full_name: string }
  address: {
    address_line_1: string
    address_line_2?: string
    admin_area_2?: string
    admin_area_1?: string
    postal_code: string
    country_code: string
  }
}

function text(value: unknown): string {
  return String(value ?? "").trim()
}

/**
 * Medusa stores a province either as the buyer typed it or as an ISO 3166-2
 * code ("us-ca"). PayPal wants the subdivision without the country prefix
 * ("CA").
 */
function normalizeProvince(province: string, country: string): string {
  const match = province.match(/^([a-z]{2})-([a-z0-9]{1,3})$/i)
  if (match && match[1].toUpperCase() === country) {
    return match[2].toUpperCase()
  }
  return province
}

/**
 * The cart's shipping address as a PayPal `purchase_units[].shipping` object,
 * or null when the cart has no address PayPal would accept (it rejects an
 * address without a street line, postal code or two-letter country).
 */
export function buildPayPalShipping(
  addr: CartShippingAddress | null | undefined
): PayPalShipping | null {
  if (!addr) return null
  const line1 = text(addr.address_1)
  const postal = text(addr.postal_code)
  const country = text(addr.country_code).toUpperCase()
  if (!line1 || !postal || country.length !== 2) return null

  const fullName = [addr.first_name, addr.last_name]
    .map(text)
    .filter(Boolean)
    .join(" ")
  const line2 = text(addr.address_2)
  const city = text(addr.city)
  const province = normalizeProvince(text(addr.province), country)

  return {
    ...(fullName ? { name: { full_name: fullName.slice(0, 300) } } : {}),
    address: {
      address_line_1: line1.slice(0, 300),
      ...(line2 ? { address_line_2: line2.slice(0, 300) } : {}),
      ...(city ? { admin_area_2: city.slice(0, 120) } : {}),
      ...(province ? { admin_area_1: province.slice(0, 300) } : {}),
      postal_code: postal.slice(0, 60),
      country_code: country,
    },
  }
}

function comparable(shipping: unknown): string {
  const s = (shipping && typeof shipping === "object" ? shipping : {}) as any
  const a = (s.address && typeof s.address === "object" ? s.address : {}) as any
  return [
    s.name?.full_name,
    a.address_line_1,
    a.address_line_2,
    a.admin_area_2,
    a.admin_area_1,
    a.postal_code,
    a.country_code,
  ]
    .map((part) => text(part).toLowerCase().replace(/\s+/g, " "))
    .join("|")
}

/** True when two PayPal shipping objects describe the same recipient/address. */
export function sameShipping(a: unknown, b: unknown): boolean {
  return comparable(a) === comparable(b)
}

/**
 * Short stable fingerprint of a shipping object, for the PayPal-Request-Id:
 * PayPal replays the stored response for a repeated request id, so an order
 * for the same cart and amount but a different address needs a different id.
 */
export function shippingFingerprint(shipping: unknown): string {
  return createHash("sha256")
    .update(comparable(shipping))
    .digest("hex")
    .slice(0, 8)
}

/**
 * Whether PayPal rejected a Create Order request because of the shipping
 * address we sent (so the order can be retried without it instead of failing
 * the checkout).
 */
export function isShippingAddressRejection(
  status: number,
  responseText: string
): boolean {
  if (status !== 400 && status !== 422) return false
  let json: any
  try {
    json = JSON.parse(responseText)
  } catch {
    return false
  }
  const details = Array.isArray(json?.details) ? json.details : []
  return details.some((detail: any) => {
    const field = String(detail?.field || "")
    const issue = String(detail?.issue || "")
    return (
      /\/shipping(\/|$)/i.test(field) ||
      /SHIPPING_ADDRESS|MISSING_SHIPPING/i.test(issue)
    )
  })
}
