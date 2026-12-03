import { describe, it, expect, vi } from "vitest"
import { PayPalCredentialResolver } from "../src/modules/paypal/utils/credential-resolver"

/**
 * recordMetric must be a single atomic upsert (INSERT ... ON CONFLICT ... count
 * = count + 1), not a read-modify-write, so concurrent captures/refunds don't
 * lose metric increments.
 */
describe("PayPalCredentialResolver.recordMetric", () => {
  it("performs a single atomic upsert (no read-then-write)", async () => {
    const raw = vi.fn().mockResolvedValue(undefined)
    // A db that would throw if used as a query builder — proving recordMetric
    // never does a separate SELECT/UPDATE round-trip.
    const db: any = () => {
      throw new Error("query builder should not be used by recordMetric")
    }
    db.raw = raw

    const resolver = new PayPalCredentialResolver(db)
    await resolver.recordMetric("capture_success")

    expect(raw).toHaveBeenCalledTimes(1)
    const sql = String(raw.mock.calls[0][0])
    expect(sql).toMatch(/insert into paypal_metric/i)
    expect(sql).toMatch(/on conflict/i)
    // The increment happens in SQL, not in JS.
    expect(sql).toMatch(/count.*\+ 1/i)
  })

  it("passes the metric name and merges metadata via bindings", async () => {
    const raw = vi.fn().mockResolvedValue(undefined)
    const db: any = () => {
      throw new Error("unused")
    }
    db.raw = raw

    const resolver = new PayPalCredentialResolver(db)
    await resolver.recordMetric("refund_success", { currency_code: "EUR" })

    const bindings = raw.mock.calls[0][1] as any[]
    expect(bindings).toContain("refund_success")
    // metadata is serialized into the bindings for the jsonb merge.
    expect(
      bindings.some((b) => typeof b === "string" && b.includes("EUR"))
    ).toBe(true)
  })

  it("never throws even if the DB call fails (metrics must not break payments)", async () => {
    const raw = vi.fn().mockRejectedValue(new Error("db down"))
    const db: any = () => {
      throw new Error("unused")
    }
    db.raw = raw

    const resolver = new PayPalCredentialResolver(db)
    await expect(
      resolver.recordMetric("capture_success")
    ).resolves.toBeUndefined()
  })
})

/**
 * getBookedCaptureTotal must sum the OTHER non-deleted capture rows on the
 * same payment (Medusa creates the current row before calling the provider).
 * A broken query would silently return null and switch off the
 * double-capture protection in capturePayment.
 */
describe("PayPalCredentialResolver.getBookedCaptureTotal", () => {
  const rows = [
    {
      id: "capt_cur",
      payment_id: "pay_1",
      amount: 30,
      raw_amount: { value: "30" },
      deleted_at: null,
    },
    {
      id: "capt_a",
      payment_id: "pay_1",
      amount: 20,
      raw_amount: { value: "20" },
      deleted_at: null,
    },
    {
      id: "capt_b",
      payment_id: "pay_1",
      amount: 5,
      raw_amount: { value: "5.5" },
      deleted_at: null,
    },
    {
      id: "capt_gone",
      payment_id: "pay_1",
      amount: 99,
      raw_amount: { value: "99" },
      deleted_at: "2026-01-01",
    },
    {
      id: "capt_other",
      payment_id: "pay_2",
      amount: 70,
      raw_amount: { value: "70" },
      deleted_at: null,
    },
  ]

  /** Minimal knex-like builder over the in-memory rows. */
  function fakeDb() {
    const db: any = (table: string) => {
      expect(table).toBe("capture")
      let filtered = [...rows]
      const q: any = {
        select: () => q,
        where: (col: string, val: string) => {
          filtered = filtered.filter((r: any) => r[col] === val)
          return q
        },
        whereNot: (col: string, val: string) => {
          filtered = filtered.filter((r: any) => r[col] !== val)
          return q
        },
        whereNull: (col: string) => {
          filtered = filtered.filter((r: any) => r[col] == null)
          return q
        },
        limit: () => q,
        then: (resolve: (v: unknown) => void) => resolve(filtered),
      }
      return q
    }
    return db
  }

  it("sums the other live captures on the payment, preferring raw_amount", async () => {
    const resolver = new PayPalCredentialResolver(fakeDb())
    expect(await resolver.getBookedCaptureTotal("capt_cur")).toBeCloseTo(
      25.5,
      6
    )
  })

  it("returns null for an unknown capture row", async () => {
    const resolver = new PayPalCredentialResolver(fakeDb())
    expect(await resolver.getBookedCaptureTotal("capt_nope")).toBeNull()
    expect(await resolver.getBookedCaptureTotal("")).toBeNull()
  })
})
