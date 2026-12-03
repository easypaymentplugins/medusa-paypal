import { describe, it, expect } from "vitest"
import { extractPayPalDecline } from "../src/modules/paypal/utils/decline-codes"

describe("extractPayPalDecline", () => {
  it("maps a 422 INSTRUMENT_DECLINED error body to a retryable decline", () => {
    const info = extractPayPalDecline({
      name: "UNPROCESSABLE_ENTITY",
      details: [{ issue: "INSTRUMENT_DECLINED" }],
    })

    expect(info).not.toBeNull()
    expect(info?.code).toBe("INSTRUMENT_DECLINED")
    expect(info?.retryable).toBe(true)
    expect(info?.message).toMatch(/declined/i)
  })

  it("maps a DECLINED capture in a 2xx order payload via processor_response", () => {
    const info = extractPayPalDecline({
      purchase_units: [
        {
          payments: {
            captures: [
              {
                status: "DECLINED",
                processor_response: {
                  response_code: "5120",
                  avs_code: "A",
                  cvv_code: "M",
                },
              },
            ],
          },
        },
      ],
    })

    expect(info).toEqual({
      code: "5120",
      message: expect.stringMatching(/insufficient funds/i),
      retryable: true,
      avs_code: "A",
      cvv_code: "M",
    })
  })

  it("marks hard-decline processor codes as not retryable", () => {
    const info = extractPayPalDecline({
      status: "DECLINED",
      processor_response: { response_code: "9500" },
    })

    expect(info?.code).toBe("9500")
    expect(info?.retryable).toBe(false)
  })

  it("falls back to a generic retryable message for an unknown processor code", () => {
    const info = extractPayPalDecline({
      status: "DECLINED",
      processor_response: { response_code: "9999" },
    })

    expect(info?.code).toBe("9999")
    expect(info?.retryable).toBe(true)
    expect(info?.message).toMatch(/declined/i)
  })

  it("returns null for a COMPLETED capture even when processor_response is present", () => {
    const info = extractPayPalDecline({
      purchase_units: [
        {
          payments: {
            captures: [
              {
                status: "COMPLETED",
                processor_response: { response_code: "0000" },
              },
            ],
          },
        },
      ],
    })

    expect(info).toBeNull()
  })

  it("returns null for empty or unrecognizable input", () => {
    expect(extractPayPalDecline(null)).toBeNull()
    expect(extractPayPalDecline(undefined)).toBeNull()
    expect(extractPayPalDecline("INSTRUMENT_DECLINED")).toBeNull()
    expect(extractPayPalDecline(42)).toBeNull()
    expect(extractPayPalDecline({})).toBeNull()
    expect(
      extractPayPalDecline({ details: [{ issue: "SOMETHING_ELSE" }] })
    ).toBeNull()
  })

  it("reads a direct capture object (body.processor_response path)", () => {
    const info = extractPayPalDecline({
      status: "DECLINED",
      processor_response: { response_code: "0500" },
    })

    expect(info?.code).toBe("0500")
    expect(info?.retryable).toBe(true)
    expect(info?.message).toMatch(/declined/i)
  })
})
