import { describe, expect, it } from "vitest"
import { resolveStorefrontUrl } from "../src/modules/paypal/utils/storefront-url"

const storeCors = "http://localhost:8000, https://shop.example.com/"

describe("resolveStorefrontUrl", () => {
  it("prefers the admin setting, then the env var, over the Origin", () => {
    const origin = "https://shop.example.com"

    expect(
      resolveStorefrontUrl({
        configured: "https://admin.example.com/",
        envUrl: "https://env.example.com",
        origin,
        storeCors,
      })
    ).toBe("https://admin.example.com")
    expect(
      resolveStorefrontUrl({
        configured: "  ",
        envUrl: "https://env.example.com/",
        origin,
        storeCors,
      })
    ).toBe("https://env.example.com")
  })

  it("falls back to an Origin listed in STORE_CORS", () => {
    expect(
      resolveStorefrontUrl({ origin: "https://shop.example.com", storeCors })
    ).toBe("https://shop.example.com")
  })

  it("never trusts an Origin missing from STORE_CORS", () => {
    expect(
      resolveStorefrontUrl({ origin: "https://evil.example.com", storeCors })
    ).toBeUndefined()
    expect(
      resolveStorefrontUrl({
        origin: "https://shop.example.com.evil.com",
        storeCors,
      })
    ).toBeUndefined()
  })

  it("does not treat a wildcard STORE_CORS as allowing every Origin", () => {
    expect(
      resolveStorefrontUrl({
        origin: "https://evil.example.com",
        storeCors: "*",
      })
    ).toBeUndefined()
  })

  it("returns undefined when nothing is available", () => {
    expect(resolveStorefrontUrl({})).toBeUndefined()
    expect(resolveStorefrontUrl({ storeCors })).toBeUndefined()
    expect(
      resolveStorefrontUrl({ origin: "http://localhost:8000" })
    ).toBeUndefined()
  })
})
