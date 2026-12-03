import { afterEach, beforeEach, describe, expect, it } from "vitest"
import {
  assertPayPalCurrencySupported,
  resolvePayPalCurrencyConfig,
} from "../src/modules/paypal/utils/currencies"

describe("resolvePayPalCurrencyConfig", () => {
  const saved = { ...process.env }
  beforeEach(() => {
    delete process.env.PAYPAL_CURRENCY
    delete process.env.PAYPAL_RESTRICT_CURRENCY
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  it("defaults to an EUR fallback with no restriction", () => {
    expect(resolvePayPalCurrencyConfig(undefined)).toEqual({ fallback: "EUR" })
  })

  it("treats a stored currency_code as a fallback, not a restriction", () => {
    // Older versions persisted "EUR" on first boot.
    const config = resolvePayPalCurrencyConfig({ currency_code: "EUR" })
    expect(config).toEqual({ fallback: "EUR" })
    expect(() =>
      assertPayPalCurrencySupported({
        currencyCode: "USD",
        paypalCurrencyOverride: config.override,
      })
    ).not.toThrow()
  })

  it("uses PAYPAL_CURRENCY as the fallback when nothing is stored", () => {
    process.env.PAYPAL_CURRENCY = "gbp"
    expect(resolvePayPalCurrencyConfig({})).toEqual({ fallback: "GBP" })
  })

  it("restricts only when the merchant opts in (settings flag)", () => {
    const config = resolvePayPalCurrencyConfig({
      currency_code: "eur",
      restrict_to_currency: true,
    })
    expect(config).toEqual({ fallback: "EUR", override: "EUR" })
    expect(() =>
      assertPayPalCurrencySupported({
        currencyCode: "USD",
        paypalCurrencyOverride: config.override,
      })
    ).toThrow(/configured for "EUR"/)
  })

  it("restricts only when the merchant opts in (env flag)", () => {
    process.env.PAYPAL_CURRENCY = "USD"
    process.env.PAYPAL_RESTRICT_CURRENCY = "true"
    expect(resolvePayPalCurrencyConfig({})).toEqual({
      fallback: "USD",
      override: "USD",
    })
  })
})
