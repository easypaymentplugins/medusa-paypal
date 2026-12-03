import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

vi.mock("../src/modules/paypal/utils/payment-session", () => ({
  findPayPalSessionForCart: vi.fn(async () => null),
  getStoredPayPalOrderId: vi.fn(() => null),
  updatePayPalSessionData: vi.fn(async () => {}),
}))

import { POST } from "../src/api/store/paypal/create-order/route"

/**
 * The Create Order request (`POST /v2/checkout/orders`) as PayPal's partner
 * review of 2026-11-17 asked for it: line items, `custom_id` on the purchase
 * unit only, `landing_page: LOGIN`, and the checkout shipping address with
 * `shipping_preference: SET_PROVIDED_ADDRESS`.
 */

const CART_ID = "cart_01M7J6CNCDW8NGSER6GXN611DG"

const CART = {
  id: CART_ID,
  total: 30,
  subtotal: 30,
  item_subtotal: 20,
  shipping_subtotal: 10,
  shipping_total: 10,
  tax_total: 0,
  discount_total: 0,
  discount_subtotal: 0,
  currency_code: "eur",
  region: { currency_code: "eur" },
  items: [
    { title: "Medusa T-Shirt", quantity: 2, unit_price: 10, subtotal: 20 },
  ],
}

const ADDRESS = {
  first_name: "Jane",
  last_name: "Doe",
  address_1: "1 Main St",
  address_2: null,
  city: "San Jose",
  province: "us-ca",
  postal_code: "95131",
  country_code: "us",
}

function makeReq(opts: {
  settings?: Record<string, unknown>
  isCard?: boolean
  address?: Record<string, unknown> | null
}) {
  const paypal = {
    getActiveCredentials: vi.fn(async () => ({
      environment: "sandbox",
      client_id: "client-1",
      client_secret: "secret-1",
    })),
    getSettings: vi.fn(async () => ({
      data: {
        additional_settings: opts.settings || {},
        api_details: {
          currency_code: "EUR",
          storefront_url: "http://localhost:8000",
        },
      },
    })),
    getAppAccessToken: vi.fn(async () => "app-token"),
    recordMetric: vi.fn(async () => null),
    recordAuditEvent: vi.fn(async () => null),
  }
  const query = {
    graph: vi.fn(async (input: { entity: string; fields: string[] }) => {
      if (input.entity === "store") return { data: [{ name: "Acme Store" }] }
      if (input.fields.some((f) => f.startsWith("shipping_address."))) {
        return {
          data: [
            {
              id: CART_ID,
              shipping_address:
                opts.address === undefined ? ADDRESS : opts.address,
            },
          ],
        }
      }
      return { data: [CART] }
    }),
  }
  const logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }
  const registry: Record<string, unknown> = {
    paypal_onboarding: paypal,
    query,
    [ContainerRegistrationKeys.LOGGER]: logger,
    [ContainerRegistrationKeys.CONFIG_MODULE]: {
      projectConfig: { http: { storeCors: "http://localhost:8000" } },
    },
  }
  const req: any = {
    body: { cart_id: CART_ID, is_card_payment: !!opts.isCard },
    headers: {},
    scope: { resolve: (key: string) => registry[key] },
  }
  return { req, logger }
}

function makeRes() {
  const res: any = { statusCode: 200, body: undefined }
  res.status = (code: number) => {
    res.statusCode = code
    return res
  }
  res.json = (body: unknown) => {
    res.body = body
    return res
  }
  return res
}

function orderCreated(id = "ORDER1") {
  return new Response(JSON.stringify({ id, status: "CREATED" }), {
    status: 201,
    headers: { "paypal-debug-id": "debug1" },
  })
}

describe("create-order request body", () => {
  const realFetch = global.fetch
  let fetchMock: ReturnType<typeof vi.fn>

  /** Parsed JSON body of the n-th call to PayPal. */
  const sentBody = (n = 0) =>
    JSON.parse(String(fetchMock.mock.calls[n][1].body))
  const sentHeader = (name: string, n = 0) =>
    new Headers(fetchMock.mock.calls[n][1].headers).get(name)

  beforeEach(() => {
    delete process.env.PAYPAL_SEND_SHIPPING_ADDRESS
    fetchMock = vi.fn(async () => orderCreated())
    global.fetch = fetchMock as any
  })

  afterEach(() => {
    global.fetch = realFetch
    vi.restoreAllMocks()
  })

  it("sends items, LOGIN, the provided shipping address, and custom_id only on the purchase unit", async () => {
    // What a store that saved the old admin defaults has stored.
    const { req } = makeReq({ settings: { landingPage: "no_preference" } })
    const res = makeRes()

    await POST(req, res)

    expect(res.body).toEqual({ id: "ORDER1" })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      "https://api-m.sandbox.paypal.com/v2/checkout/orders"
    )
    expect(sentHeader("PayPal-Partner-Attribution-Id")).toBe("MBJ_Medusa_SI")

    const body = sentBody()
    expect(Object.keys(body).sort()).toEqual([
      "intent",
      "payment_source",
      "purchase_units",
    ])
    expect(body).not.toHaveProperty("custom_id")

    const unit = body.purchase_units[0]
    expect(unit.custom_id).toBe(CART_ID)
    expect(unit.items).toEqual([
      {
        name: "Medusa T-Shirt",
        quantity: "2",
        unit_amount: { currency_code: "EUR", value: "10.00" },
      },
    ])
    expect(unit.amount).toEqual({
      currency_code: "EUR",
      value: "30.00",
      breakdown: {
        item_total: { currency_code: "EUR", value: "20.00" },
        shipping: { currency_code: "EUR", value: "10.00" },
      },
    })
    expect(unit.shipping).toEqual({
      name: { full_name: "Jane Doe" },
      address: {
        address_line_1: "1 Main St",
        admin_area_2: "San Jose",
        admin_area_1: "CA",
        postal_code: "95131",
        country_code: "US",
      },
    })

    const context = body.payment_source.paypal.experience_context
    expect(context.landing_page).toBe("LOGIN")
    expect(context.shipping_preference).toBe("SET_PROVIDED_ADDRESS")
    expect(context.user_action).toBe("PAY_NOW")
    expect(context.brand_name).toBe("Acme Store")
  })

  it("sends the address on card orders, without wallet-only context", async () => {
    const { req } = makeReq({ isCard: true })

    await POST(req, makeRes())

    const body = sentBody()
    expect(body).not.toHaveProperty("custom_id")
    expect(body.purchase_units[0].shipping.address.postal_code).toBe("95131")
    expect(body.purchase_units[0].items).toHaveLength(1)
    expect(body.payment_source.card.experience_context).toEqual({
      return_url: "http://localhost:8000/checkout",
      cancel_url: "http://localhost:8000/cart",
    })
    expect(body.payment_source.paypal).toBeUndefined()
  })

  it("sends no address or shipping preference when the cart has none", async () => {
    const { req } = makeReq({ address: null })

    await POST(req, makeRes())

    const body = sentBody()
    expect(body.purchase_units[0].shipping).toBeUndefined()
    expect(
      body.payment_source.paypal.experience_context.shipping_preference
    ).toBeUndefined()
  })

  it("honors the merchant turning the shipping address off", async () => {
    const { req } = makeReq({ settings: { sendShippingAddress: false } })

    await POST(req, makeRes())

    expect(sentBody().purchase_units[0].shipping).toBeUndefined()
  })

  it("uses a different PayPal-Request-Id for a different address", async () => {
    await POST(makeReq({}).req, makeRes())
    await POST(
      makeReq({ address: { ...ADDRESS, postal_code: "10001" } }).req,
      makeRes()
    )

    const first = sentHeader("PayPal-Request-Id", 0)
    const second = sentHeader("PayPal-Request-Id", 1)
    expect(first).toContain(`pp-create-${CART_ID}-30.00-EUR-`)
    expect(second).not.toBe(first)
    expect((first || "").length).toBeLessThanOrEqual(108)
  })

  it("retries without the address when PayPal rejects it", async () => {
    fetchMock
      .mockImplementationOnce(
        async () =>
          new Response(
            JSON.stringify({
              name: "UNPROCESSABLE_ENTITY",
              details: [
                {
                  field: "/purchase_units/0/shipping/address/admin_area_1",
                  issue: "SHIPPING_ADDRESS_INVALID",
                },
              ],
            }),
            { status: 422, headers: { "paypal-debug-id": "debug-rejected" } }
          )
      )
      .mockImplementationOnce(async () => orderCreated("ORDER2"))
    const { req, logger } = makeReq({})
    const res = makeRes()

    await POST(req, res)

    expect(res.body).toEqual({ id: "ORDER2" })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const retry = sentBody(1)
    expect(retry.purchase_units[0].shipping).toBeUndefined()
    expect(
      retry.payment_source.paypal.experience_context.shipping_preference
    ).toBeUndefined()
    expect(retry.purchase_units[0].items).toHaveLength(1)
    expect(sentHeader("PayPal-Request-Id", 1)).not.toBe(
      sentHeader("PayPal-Request-Id", 0)
    )
    expect(logger.warn).toHaveBeenCalled()
  })

  it("does not send the old 'PayPal' placeholder as the merchant's own name", async () => {
    // What the admin form pre-filled, and stores saved, before 1.3.10.
    const { req } = makeReq({
      settings: { brandName: "PayPal", creditCardStatementName: " paypal " },
    })

    await POST(req, makeRes())

    const body = sentBody()
    expect(body.payment_source.paypal.experience_context.brand_name).toBe(
      "Acme Store"
    )
    expect(body.purchase_units[0]).not.toHaveProperty("soft_descriptor")
  })

  it("sends the names a merchant actually entered", async () => {
    const { req } = makeReq({
      settings: {
        brandName: "Nordic Threads",
        creditCardStatementName: "NORDIC THREADS APPAREL STORE",
      },
    })

    await POST(req, makeRes())

    const body = sentBody()
    expect(body.payment_source.paypal.experience_context.brand_name).toBe(
      "Nordic Threads"
    )
    // PayPal allows 22 characters for the statement descriptor.
    expect(body.purchase_units[0].soft_descriptor).toBe(
      "NORDIC THREADS APPAREL"
    )
  })

  it("does not retry a failure unrelated to the address", async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            name: "UNPROCESSABLE_ENTITY",
            details: [{ issue: "ITEM_TOTAL_MISMATCH" }],
          }),
          { status: 422 }
        )
    )
    const res = makeRes()

    await POST(makeReq({}).req, res)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(res.statusCode).toBe(500)
  })
})
