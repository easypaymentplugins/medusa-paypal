import { describe, expect, it } from "vitest"
import {
  buildPayPalShipping,
  isShippingAddressRejection,
  resolveLandingPage,
  sameShipping,
  shippingFingerprint,
} from "../src/modules/paypal/utils/order-context"

describe("resolveLandingPage", () => {
  it("defaults to LOGIN, as PayPal's partner review requires", () => {
    expect(resolveLandingPage(undefined)).toBe("LOGIN")
    expect(resolveLandingPage("")).toBe("LOGIN")
    expect(resolveLandingPage("login")).toBe("LOGIN")
  })

  it("sends LOGIN for a stored legacy 'no_preference'", () => {
    expect(resolveLandingPage("no_preference")).toBe("LOGIN")
    expect(resolveLandingPage("NO_PREFERENCE")).toBe("LOGIN")
  })

  it("maps the guest-checkout choice to experience_context's GUEST_CHECKOUT", () => {
    expect(resolveLandingPage("billing")).toBe("GUEST_CHECKOUT")
    expect(resolveLandingPage("guest_checkout")).toBe("GUEST_CHECKOUT")
  })
})

describe("buildPayPalShipping", () => {
  const cartAddress = {
    first_name: "Jane",
    last_name: "Doe",
    address_1: "1 Main St",
    address_2: "Apt 4",
    city: "San Jose",
    province: "us-ca",
    postal_code: "95131",
    country_code: "us",
  }

  it("maps a Medusa cart address to PayPal's shipping object", () => {
    expect(buildPayPalShipping(cartAddress)).toEqual({
      name: { full_name: "Jane Doe" },
      address: {
        address_line_1: "1 Main St",
        address_line_2: "Apt 4",
        admin_area_2: "San Jose",
        admin_area_1: "CA",
        postal_code: "95131",
        country_code: "US",
      },
    })
  })

  it("keeps a province that is not an ISO code for the same country", () => {
    expect(
      buildPayPalShipping({ ...cartAddress, province: "California" })?.address
        .admin_area_1
    ).toBe("California")
    expect(
      buildPayPalShipping({ ...cartAddress, province: "ca-on" })?.address
        .admin_area_1
    ).toBe("ca-on")
  })

  it("omits the optional parts that are empty", () => {
    expect(
      buildPayPalShipping({
        address_1: " 1 Main St ",
        postal_code: "95131",
        country_code: "US",
      })
    ).toEqual({
      address: {
        address_line_1: "1 Main St",
        postal_code: "95131",
        country_code: "US",
      },
    })
  })

  it("returns null for an address PayPal would reject", () => {
    expect(buildPayPalShipping(null)).toBeNull()
    expect(buildPayPalShipping({})).toBeNull()
    expect(buildPayPalShipping({ ...cartAddress, address_1: "" })).toBeNull()
    expect(
      buildPayPalShipping({ ...cartAddress, postal_code: null })
    ).toBeNull()
    expect(
      buildPayPalShipping({ ...cartAddress, country_code: "USA" })
    ).toBeNull()
  })
})

describe("sameShipping / shippingFingerprint", () => {
  const a = buildPayPalShipping({
    first_name: "Jane",
    last_name: "Doe",
    address_1: "1 Main St",
    city: "San Jose",
    province: "CA",
    postal_code: "95131",
    country_code: "US",
  })

  it("treats case and spacing differences as the same address", () => {
    const echoed = {
      name: { full_name: "jane  doe" },
      address: {
        address_line_1: "1 MAIN ST",
        admin_area_2: "San Jose",
        admin_area_1: "CA",
        postal_code: "95131",
        country_code: "US",
      },
    }
    expect(sameShipping(a, echoed)).toBe(true)
    expect(shippingFingerprint(a)).toBe(shippingFingerprint(echoed))
  })

  it("detects a changed address or recipient", () => {
    const moved = { ...a!, address: { ...a!.address, postal_code: "10001" } }
    const renamed = { ...a!, name: { full_name: "John Doe" } }
    expect(sameShipping(a, moved)).toBe(false)
    expect(sameShipping(a, renamed)).toBe(false)
    expect(sameShipping(a, undefined)).toBe(false)
    expect(shippingFingerprint(a)).not.toBe(shippingFingerprint(moved))
  })

  it("produces a short id-safe fingerprint", () => {
    expect(shippingFingerprint(a)).toMatch(/^[0-9a-f]{8}$/)
  })
})

describe("isShippingAddressRejection", () => {
  const body = (details: unknown[]) =>
    JSON.stringify({ name: "UNPROCESSABLE_ENTITY", details })

  it("recognizes a rejection that points at the shipping address", () => {
    expect(
      isShippingAddressRejection(
        422,
        body([
          {
            field: "/purchase_units/0/shipping/address/postal_code",
            issue: "POSTAL_CODE_REQUIRED",
          },
        ])
      )
    ).toBe(true)
    expect(
      isShippingAddressRejection(
        422,
        body([{ issue: "SHIPPING_ADDRESS_INVALID" }])
      )
    ).toBe(true)
    expect(
      isShippingAddressRejection(
        400,
        body([
          {
            field: "/purchase_units/0/shipping",
            issue: "MISSING_REQUIRED_PARAMETER",
          },
        ])
      )
    ).toBe(true)
  })

  it("ignores other failures", () => {
    expect(
      isShippingAddressRejection(
        422,
        body([
          {
            field: "/purchase_units/0/amount/breakdown/item_total",
            issue: "ITEM_TOTAL_MISMATCH",
          },
        ])
      )
    ).toBe(false)
    expect(
      isShippingAddressRejection(
        500,
        body([{ issue: "SHIPPING_ADDRESS_INVALID" }])
      )
    ).toBe(false)
    expect(isShippingAddressRejection(422, "not json")).toBe(false)
    expect(isShippingAddressRejection(422, "{}")).toBe(false)
  })
})
