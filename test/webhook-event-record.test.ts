import { afterEach, describe, expect, it, vi } from "vitest"
import { readFileSync } from "fs"
import { join } from "path"
import PayPalModuleService from "../src/modules/paypal/service"

/**
 * Regressions from issue #2 (1.3.15):
 * - a status-only update sent `attempt_count: undefined`, which the ORM
 *   rejects, so the write was lost and the event stayed "processing";
 * - a repeated event_id was only recognised as a duplicate from the error's
 *   wording, which Medusa 2.23 changed, so the webhook answered 500;
 * - Express 4 style `:path*` matchers stopped Medusa 2.23 from booting.
 */

function makeService() {
  const svc: any = Object.create(PayPalModuleService.prototype)
  svc.updatePayPalWebhookEvents = vi.fn(async (data: unknown) => data)
  svc.createPayPalWebhookEvents = vi.fn()
  svc.listPayPalWebhookEvents = vi.fn(async () => [])
  return svc
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("updateWebhookEventRecord", () => {
  it("omits attempt_count and resource_id when the caller leaves them out", async () => {
    const svc = makeService()
    const processedAt = new Date()
    await svc.updateWebhookEventRecord({
      id: "evt_1",
      status: "processed",
      processed_at: processedAt,
    })
    const sent = svc.updatePayPalWebhookEvents.mock.calls[0][0]
    expect(sent).toEqual({
      id: "evt_1",
      status: "processed",
      next_retry_at: null,
      processed_at: processedAt,
      last_error: null,
    })
    expect("attempt_count" in sent).toBe(false)
    expect("resource_id" in sent).toBe(false)
  })

  it("passes attempt_count and resource_id through when given, including null", async () => {
    const svc = makeService()
    await svc.updateWebhookEventRecord({
      id: "evt_1",
      status: "failed",
      attempt_count: 3,
      resource_id: null,
    })
    const sent = svc.updatePayPalWebhookEvents.mock.calls[0][0]
    expect(sent.attempt_count).toBe(3)
    expect(sent.resource_id).toBeNull()
  })

  it("logs and rethrows when the write fails", async () => {
    const svc = makeService()
    svc.updatePayPalWebhookEvents.mockRejectedValueOnce(new Error("db down"))
    const log = vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(
      svc.updateWebhookEventRecord({ id: "evt_1", status: "processed" })
    ).rejects.toThrow("db down")
    expect(log).toHaveBeenCalledWith(
      "[PayPal] webhook: failed to update event record",
      expect.objectContaining({ id: "evt_1", error: "db down" })
    )
  })
})

describe("createWebhookEventRecord", () => {
  const input = { event_id: "WH-1", event_type: "PAYMENT.CAPTURE.COMPLETED" }

  it("treats Medusa's mapped 'already exists' error as a duplicate", async () => {
    const svc = makeService()
    const existing = { id: "row_1", event_id: "WH-1" }
    svc.createPayPalWebhookEvents.mockRejectedValueOnce(
      Object.assign(
        new Error("Paypal webhook event with event_id: WH-1, already exists."),
        { type: "invalid_data" }
      )
    )
    svc.listPayPalWebhookEvents.mockResolvedValueOnce([existing])
    await expect(svc.createWebhookEventRecord(input)).resolves.toEqual({
      created: false,
      event: existing,
    })
    expect(svc.listPayPalWebhookEvents).toHaveBeenCalledWith(
      { event_id: "WH-1" },
      { take: 1 }
    )
  })

  it("rethrows when the insert failed and no row exists", async () => {
    const svc = makeService()
    svc.createPayPalWebhookEvents.mockRejectedValueOnce(new Error("db down"))
    await expect(svc.createWebhookEventRecord(input)).rejects.toThrow("db down")
  })

  it("rethrows the insert error when the lookup also fails", async () => {
    const svc = makeService()
    svc.createPayPalWebhookEvents.mockRejectedValueOnce(new Error("db down"))
    svc.listPayPalWebhookEvents.mockRejectedValueOnce(new Error("still down"))
    await expect(svc.createWebhookEventRecord(input)).rejects.toThrow("db down")
  })

  it("returns created: true on a fresh insert", async () => {
    const svc = makeService()
    svc.createPayPalWebhookEvents.mockResolvedValueOnce({ id: "row_2" })
    await expect(svc.createWebhookEventRecord(input)).resolves.toEqual({
      created: true,
      event: { id: "row_2" },
    })
  })
})

describe("API middleware matchers", () => {
  it("uses no Express 4 `:param*` syntax (Medusa 2.23 / Express 5 can't register it)", () => {
    const src = readFileSync(
      join(__dirname, "../src/api/middlewares.ts"),
      "utf8"
    )
    const matchers = [...src.matchAll(/matcher:\s*"([^"]+)"/g)].map((m) => m[1])
    expect(matchers.length).toBeGreaterThan(0)
    for (const m of matchers) {
      expect(m).not.toMatch(/:\w+[*+?]/)
    }
  })
})
