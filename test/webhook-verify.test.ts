import { afterEach, describe, it, expect } from "vitest"
import {
  rawBodyToString,
  composeVerifyRequestBody,
  resolveWebhookEventJson,
  resolveWebhookId,
  isTrustedPayPalCertUrl,
  isWebhookVerificationSuccess,
} from "../src/modules/paypal/utils/webhook-verify"

describe("rawBodyToString", () => {
  it("returns null for nullish input", () => {
    expect(rawBodyToString(null)).toBeNull()
    expect(rawBodyToString(undefined)).toBeNull()
  })

  it("returns non-empty strings, null for empty", () => {
    expect(rawBodyToString("{}")).toBe("{}")
    expect(rawBodyToString("")).toBeNull()
  })

  it("decodes Buffers", () => {
    expect(rawBodyToString(Buffer.from("hello"))).toBe("hello")
    expect(rawBodyToString(Buffer.alloc(0))).toBeNull()
  })

  it("decodes Uint8Array", () => {
    expect(rawBodyToString(new TextEncoder().encode("hi"))).toBe("hi")
    expect(rawBodyToString(new Uint8Array(0))).toBeNull()
  })

  it("returns null for unsupported types", () => {
    expect(rawBodyToString(123)).toBeNull()
    expect(rawBodyToString({})).toBeNull()
  })
})

describe("composeVerifyRequestBody", () => {
  it("builds valid JSON with the raw event injected verbatim", () => {
    const body = composeVerifyRequestBody(
      {
        auth_algo: "SHA256withRSA",
        cert_url: "https://api.paypal.com/cert",
        transmission_id: "abc",
        transmission_sig: "sig",
        transmission_time: "2026-01-01T00:00:00Z",
        webhook_id: "WH-1",
      },
      '{"id":"evt-1","event_type":"PAYMENT.CAPTURE.COMPLETED"}'
    )
    const parsed = JSON.parse(body)
    expect(parsed.webhook_id).toBe("WH-1")
    expect(parsed.transmission_id).toBe("abc")
    expect(parsed.webhook_event.id).toBe("evt-1")
    expect(parsed.webhook_event.event_type).toBe("PAYMENT.CAPTURE.COMPLETED")
  })

  it("omits undefined / null header fields", () => {
    const body = composeVerifyRequestBody(
      { a: "1", b: undefined, c: null, webhook_id: "WH" },
      "{}"
    )
    const parsed = JSON.parse(body)
    expect(parsed).toHaveProperty("a", "1")
    expect(parsed).not.toHaveProperty("b")
    expect(parsed).not.toHaveProperty("c")
    expect(parsed.webhook_event).toEqual({})
  })

  it("produces valid JSON even with no header fields", () => {
    const body = composeVerifyRequestBody({}, "{}")
    expect(() => JSON.parse(body)).not.toThrow()
    expect(JSON.parse(body)).toEqual({ webhook_event: {} })
  })

  it("does not re-encode the webhook event (byte-preserving)", () => {
    // Non-ASCII must survive verbatim so the hash matches what PayPal signed.
    const raw = '{"name":"José","n":1000}'
    const body = composeVerifyRequestBody({ webhook_id: "WH" }, raw)
    expect(body).toContain(raw)
  })
})

describe("resolveWebhookEventJson", () => {
  it("prefers a non-blank raw body", () => {
    expect(resolveWebhookEventJson('{"a":1}', { a: 2 })).toBe('{"a":1}')
  })

  it("falls back to serializing the parsed body", () => {
    expect(resolveWebhookEventJson(null, { a: 2 })).toBe('{"a":2}')
    expect(resolveWebhookEventJson("   ", { a: 3 })).toBe('{"a":3}')
    expect(resolveWebhookEventJson(undefined, { a: 4 })).toBe('{"a":4}')
  })

  it("serializes to {} when nothing is available", () => {
    expect(resolveWebhookEventJson(null, null)).toBe("{}")
    expect(resolveWebhookEventJson(undefined, undefined)).toBe("{}")
  })
})

describe("resolveWebhookId", () => {
  const saved = { ...process.env }
  afterEach(() => {
    process.env = { ...saved }
  })

  it("reads the id registered under api_details.webhook_ids", () => {
    delete process.env.PAYPAL_WEBHOOK_ID_SANDBOX
    const settings = {
      api_details: { webhook_ids: { sandbox: "WH-SB", live: "WH-LIVE" } },
    }
    expect(resolveWebhookId("sandbox", settings)).toBe("WH-SB")
    expect(resolveWebhookId("live", settings)).toBe("WH-LIVE")
  })

  it("still honors top-level ids and the env override", () => {
    delete process.env.PAYPAL_WEBHOOK_ID_SANDBOX
    expect(resolveWebhookId("sandbox", { webhook_ids: { sandbox: "A" } })).toBe(
      "A"
    )
    process.env.PAYPAL_WEBHOOK_ID_SANDBOX = "ENV"
    expect(resolveWebhookId("sandbox", {})).toBe("ENV")
  })

  it("returns undefined when nothing is configured", () => {
    delete process.env.PAYPAL_WEBHOOK_ID_LIVE
    expect(resolveWebhookId("live", {})).toBeUndefined()
  })
})

describe("isTrustedPayPalCertUrl", () => {
  it("accepts https certificate URLs on paypal.com hosts", () => {
    for (const url of [
      "https://api.paypal.com/v1/notifications/certs/CERT-1",
      "https://api.sandbox.paypal.com/v1/notifications/certs/CERT-1",
      "https://api-m.paypal.com/v1/notifications/certs/CERT-1",
      "https://api-m.sandbox.paypal.com/v1/notifications/certs/CERT-1",
      "https://www.paypal.com/cert",
    ]) {
      expect(isTrustedPayPalCertUrl(url)).toBe(true)
    }
  })

  it("rejects other hosts, look-alikes and plain http", () => {
    for (const url of [
      "http://api.paypal.com/cert",
      "https://evil.com/cert",
      "https://paypal.com.evil.com/cert",
      "https://evilpaypal.com/cert",
      "https://api.paypal.com@evil.com/cert",
      "not a url",
    ]) {
      expect(isTrustedPayPalCertUrl(url)).toBe(false)
    }
  })
})

describe("isWebhookVerificationSuccess", () => {
  it("accepts PayPal's SUCCESS status only", () => {
    expect(isWebhookVerificationSuccess("SUCCESS")).toBe(true)
    expect(isWebhookVerificationSuccess("FAILURE")).toBe(false)
    expect(isWebhookVerificationSuccess("VERIFIED")).toBe(false)
    expect(isWebhookVerificationSuccess(undefined)).toBe(false)
  })
})
