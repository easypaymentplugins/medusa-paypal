import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { PAYPAL_PARTNER_ATTRIBUTION_ID } from "../src/modules/paypal/utils/partner"

/**
 * Every request to PayPal must carry the BN code. `paypalFetch` enforces it so
 * a call site that forgets the header (order lookups, webhook verification,
 * the invoice subscriber all did) is still attributed.
 */

const HEADER = "PayPal-Partner-Attribution-Id"

async function loadModule() {
  vi.resetModules()
  return await import("../src/modules/paypal/utils/paypal-fetch")
}

/** Read one header off whatever shape `init.headers` has. */
function headerOf(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers as HeadersInit | undefined).get(name)
}

describe("withPartnerAttribution", () => {
  it("adds the BN code when no headers are given", async () => {
    const { withPartnerAttribution } = await loadModule()
    const init = withPartnerAttribution(
      "https://api-m.sandbox.paypal.com/v2/checkout/orders/ABC"
    )
    expect(headerOf(init, HEADER)).toBe(PAYPAL_PARTNER_ATTRIBUTION_ID)
  })

  it("adds it to a plain-object headers bag and keeps the other headers", async () => {
    const { withPartnerAttribution } = await loadModule()
    const init = withPartnerAttribution(
      "https://api-m.paypal.com/v2/checkout/orders/ABC",
      { method: "GET", headers: { Authorization: "Bearer t" } }
    )
    expect(init.method).toBe("GET")
    expect(init.headers).toEqual({
      Authorization: "Bearer t",
      [HEADER]: PAYPAL_PARTNER_ATTRIBUTION_ID,
    })
  })

  it("adds it to a Headers instance without mutating the caller's object", async () => {
    const { withPartnerAttribution } = await loadModule()
    const original = new Headers({ Authorization: "Bearer t" })
    const init = withPartnerAttribution("https://api-m.paypal.com/x", {
      headers: original,
    })
    expect(headerOf(init, HEADER)).toBe(PAYPAL_PARTNER_ATTRIBUTION_ID)
    expect(headerOf(init, "Authorization")).toBe("Bearer t")
    expect(original.has(HEADER)).toBe(false)
  })

  it("adds it to an array of header pairs", async () => {
    const { withPartnerAttribution } = await loadModule()
    const init = withPartnerAttribution("https://api-m.paypal.com/x", {
      headers: [["Authorization", "Bearer t"]],
    })
    expect(init.headers).toEqual([
      ["Authorization", "Bearer t"],
      [HEADER, PAYPAL_PARTNER_ATTRIBUTION_ID],
    ])
  })

  it("keeps a BN code the caller already set, whatever its casing", async () => {
    const { withPartnerAttribution } = await loadModule()
    const given: RequestInit = {
      headers: { "paypal-partner-attribution-id": "CALLER_CODE" },
    }
    const init = withPartnerAttribution("https://api-m.paypal.com/x", given)
    expect(init).toBe(given)
    expect(headerOf(init, HEADER)).toBe("CALLER_CODE")
  })

  it("leaves non-PayPal hosts alone", async () => {
    const { withPartnerAttribution } = await loadModule()
    for (const url of [
      "https://mbjtechnolabs.com/medusa-seller-onboarding/seller-onboarding.php",
      "https://hooks.example.com/alerts",
      "https://paypal.com.evil.example/x",
      "not a url",
    ]) {
      const given: RequestInit = { headers: { "Content-Type": "text/plain" } }
      const init = withPartnerAttribution(url, given)
      expect(init).toBe(given)
      expect(headerOf(init, HEADER)).toBeNull()
    }
  })
})

describe("paypalFetch partner attribution", () => {
  const realFetch = global.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    global.fetch = realFetch
  })

  it("sends the BN code on a PayPal call whose call site did not set it", async () => {
    const { paypalFetch } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"))
    global.fetch = fetchMock as any

    await paypalFetch(
      "https://api-m.sandbox.paypal.com/v2/checkout/orders/5BU421107N098205S",
      { method: "GET", headers: { Authorization: "Bearer t" } }
    )

    const sent = fetchMock.mock.calls[0][1] as RequestInit
    expect(headerOf(sent, HEADER)).toBe(PAYPAL_PARTNER_ATTRIBUTION_ID)
    expect(headerOf(sent, "Authorization")).toBe("Bearer t")
  })

  it("sends it through the retry wrapper too", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"))
    global.fetch = fetchMock as any

    await paypalFetchWithRetry(
      "https://api-m.paypal.com/v1/notifications/verify-webhook-signature",
      { method: "POST", body: "{}" }
    )

    const sent = fetchMock.mock.calls[0][1] as RequestInit
    expect(headerOf(sent, HEADER)).toBe(PAYPAL_PARTNER_ATTRIBUTION_ID)
  })

  it("does not send it to the partner onboarding service", async () => {
    const { paypalFetch } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"))
    global.fetch = fetchMock as any

    await paypalFetch(
      "https://mbjtechnolabs.com/medusa-seller-onboarding/seller-onboarding.php",
      { method: "POST" }
    )

    const sent = fetchMock.mock.calls[0][1] as RequestInit
    expect(headerOf(sent, HEADER)).toBeNull()
  })
})
