import { afterEach, describe, expect, it } from "vitest"
import {
  getPayPalConfig,
  PARTNER_SELLER_NONCE,
} from "../src/modules/paypal/types/config"

describe("seller nonce", () => {
  const original = process.env.PAYPAL_SELLER_NONCE

  afterEach(() => {
    if (original === undefined) delete process.env.PAYPAL_SELLER_NONCE
    else process.env.PAYPAL_SELLER_NONCE = original
  })

  it("defaults to the partner service's nonce so the onboarding exchange matches", () => {
    delete process.env.PAYPAL_SELLER_NONCE
    expect(getPayPalConfig().sellerNonce).toBe(PARTNER_SELLER_NONCE)
    expect(getPayPalConfig().sellerNonce).toBe(getPayPalConfig().sellerNonce)
  })

  it("honors an explicit PAYPAL_SELLER_NONCE", () => {
    process.env.PAYPAL_SELLER_NONCE = "custom-nonce"
    expect(getPayPalConfig().sellerNonce).toBe("custom-nonce")
  })
})
