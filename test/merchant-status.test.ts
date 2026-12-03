import { describe, expect, it } from "vitest"
import {
  EMAIL_NOT_CONFIRMED_MESSAGE,
  PAYMENTS_NOT_RECEIVABLE_MESSAGE,
  evaluateMerchantStatus,
} from "../src/modules/paypal/utils/merchant-status"

/** A fully onboarded seller, as PayPal returns it. */
function healthy(): Record<string, any> {
  return {
    merchant_id: "HF8EHM438NFH8",
    payments_receivable: true,
    primary_email_confirmed: true,
    products: [
      { name: "PPCP_CUSTOM", vetting_status: "SUBSCRIBED" },
      { name: "PPCP_STANDARD", vetting_status: "SUBSCRIBED" },
    ],
    capabilities: [
      { name: "PAY_WITH_PAYPAL", status: "ACTIVE" },
      { name: "CUSTOM_CARD_PROCESSING", status: "ACTIVE" },
    ],
  }
}

function codes(input: unknown) {
  return evaluateMerchantStatus(input).notices.map((n) => n.code)
}

describe("evaluateMerchantStatus", () => {
  it("reports no notices for a fully onboarded seller", () => {
    const status = evaluateMerchantStatus(healthy())
    expect(status.notices).toEqual([])
    expect(status.merchant_id).toBe("HF8EHM438NFH8")
    expect(status.paypal_payments).toEqual({
      enabled: true,
      vetting_status: "SUBSCRIBED",
      capability_status: "ACTIVE",
    })
    expect(status.card_payments.enabled).toBe(true)
  })

  it("shows PayPal's exact message when the email is not confirmed", () => {
    const status = evaluateMerchantStatus({
      ...healthy(),
      primary_email_confirmed: false,
    })
    expect(status.notices).toEqual([
      {
        code: "email_not_confirmed",
        level: "error",
        message:
          "Attention: Please confirm your email address on https://www.paypal.com/businessprofile/settings in order to receive payments! You currently cannot receive payments.",
      },
    ])
    expect(status.notices[0].message).toBe(EMAIL_NOT_CONFIRMED_MESSAGE)
  })

  it("shows PayPal's exact message when payments are not receivable", () => {
    const status = evaluateMerchantStatus({
      ...healthy(),
      payments_receivable: false,
    })
    expect(status.notices).toEqual([
      {
        code: "payments_not_receivable",
        level: "error",
        message:
          "Attention: You currently cannot receive payments due to restriction on your PayPal account. Please reach out to PayPal Customer Support or connect to https://www.paypal.com for more information.",
      },
    ])
    expect(status.notices[0].message).toBe(PAYMENTS_NOT_RECEIVABLE_MESSAGE)
  })

  it("does not warn about fields PayPal did not send", () => {
    const input = healthy()
    delete input.payments_receivable
    delete input.primary_email_confirmed
    const status = evaluateMerchantStatus(input)
    expect(status.payments_receivable).toBeNull()
    expect(status.primary_email_confirmed).toBeNull()
    expect(status.notices).toEqual([])
  })

  it("needs PPCP_STANDARD subscribed AND PAY_WITH_PAYPAL active for PayPal payments", () => {
    const notSubscribed = healthy()
    notSubscribed.products[1].vetting_status = "IN_REVIEW"
    expect(codes(notSubscribed)).toEqual(["paypal_payments_not_enabled"])

    const notActive = healthy()
    notActive.capabilities[0].status = "SUSPENDED"
    const status = evaluateMerchantStatus(notActive)
    expect(status.paypal_payments.enabled).toBe(false)
    expect(status.notices[0].code).toBe("paypal_payments_not_enabled")
    expect(status.notices[0].level).toBe("error")
    expect(status.notices[0].message).toContain("SUSPENDED")
  })

  it("needs PPCP_CUSTOM subscribed AND CUSTOM_CARD_PROCESSING active for card payments", () => {
    const notSubscribed = healthy()
    notSubscribed.products[0].vetting_status = "NEED_MORE_DATA"
    expect(codes(notSubscribed)).toEqual(["card_payments_not_enabled"])

    const noCapability = healthy()
    noCapability.capabilities.pop()
    const status = evaluateMerchantStatus(noCapability)
    expect(status.card_payments).toEqual({
      enabled: false,
      vetting_status: "SUBSCRIBED",
      capability_status: null,
    })
    expect(status.notices[0].level).toBe("warning")
  })

  it("words the card notice by vetting status", () => {
    const messageFor = (vetting: string | undefined) => {
      const input = healthy()
      if (vetting === undefined) input.products.shift()
      else input.products[0].vetting_status = vetting
      return evaluateMerchantStatus(input).notices[0].message
    }
    expect(messageFor("NEED_MORE_DATA")).toContain("needs more information")
    expect(messageFor("IN_REVIEW")).toContain("still reviewing")
    expect(messageFor("PENDING")).toContain("still reviewing")
    expect(messageFor("DENIED")).toContain("declined")
    expect(messageFor(undefined)).toContain("connect your PayPal account again")
    expect(messageFor("SOMETHING_NEW")).toContain("SOMETHING_NEW")
  })

  it("matches names and statuses case-insensitively", () => {
    const input = healthy()
    input.products[0] = { name: "ppcp_custom", vetting_status: "subscribed" }
    input.capabilities[1] = { name: "custom_card_processing", status: "active" }
    expect(evaluateMerchantStatus(input).card_payments.enabled).toBe(true)
  })

  it("lists every failed check, most serious first", () => {
    expect(
      codes({ payments_receivable: false, primary_email_confirmed: false })
    ).toEqual([
      "email_not_confirmed",
      "payments_not_receivable",
      "paypal_payments_not_enabled",
      "card_payments_not_enabled",
    ])
  })

  it("never throws on junk input", () => {
    for (const junk of [null, undefined, "x", 5, [], { products: "nope" }]) {
      expect(() => evaluateMerchantStatus(junk)).not.toThrow()
    }
  })
})
