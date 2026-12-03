import { describe, it, expect } from "vitest"
import { redactBody } from "../src/modules/paypal/utils/request-logger"

/**
 * The request log is handed to PayPal for integration review, so redaction has
 * to hide credentials without hiding the payment data the reviewer reads.
 */

const REDACTED = "[REDACTED]"

describe("request log body redaction", () => {
  it("keeps PayPal's payments.authorizations collection readable", () => {
    const order = {
      id: "5NS811365C734960T",
      purchase_units: [
        {
          payments: {
            authorizations: [
              {
                id: "6XW253650M454915N",
                status: "CREATED",
                amount: { currency_code: "EUR", value: "40.00" },
                expiration_time: "2026-12-15T12:13:39Z",
              },
            ],
          },
        },
      ],
    }

    expect(redactBody(order)).toEqual(order)
  })

  it("still redacts authorization credentials", () => {
    expect(
      redactBody({
        authorization: "Bearer abc",
        Authorization: "Basic abc",
        authorization_code: "C21AA",
        auth_code: "C21AA",
      })
    ).toEqual({
      authorization: REDACTED,
      Authorization: REDACTED,
      authorization_code: REDACTED,
      auth_code: REDACTED,
    })
  })

  it("redacts tokens and secrets, including the JS SDK client token", () => {
    expect(
      redactBody({
        client_token: "eyJicmFpbnRyZWUiOnt9fQ==",
        access_token: "A21AA",
        refresh_token: "R23AA",
        client_secret: "shh",
        expires_in: 3600,
      })
    ).toEqual({
      client_token: REDACTED,
      access_token: REDACTED,
      refresh_token: REDACTED,
      client_secret: REDACTED,
      expires_in: 3600,
    })
  })

  it("redacts phone and card numbers inside nested objects", () => {
    expect(
      redactBody({
        payer: { phone: { phone_number: { national_number: "4085551234" } } },
        card: { number: "4111111111111111", expiry: "2030-01", name: "A B" },
      })
    ).toEqual({
      payer: { phone: { phone_number: REDACTED } },
      card: { number: REDACTED, expiry: REDACTED, name: "A B" },
    })
  })
})
