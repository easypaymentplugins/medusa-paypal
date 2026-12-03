import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

/**
 * paypalFetchWithRetry is the retry wrapper now wired into capture/refund. These
 * tests mock global.fetch and re-import the module per test (vi.resetModules) so
 * the module-level circuit-breaker state starts clean each time.
 */

function jsonResponse(status: number, body: any = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

async function loadModule() {
  vi.resetModules()
  return await import("../src/modules/paypal/utils/paypal-fetch")
}

describe("paypalFetchWithRetry", () => {
  const realFetch = global.fetch

  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    global.fetch = realFetch
  })

  it("returns immediately on a 2xx without retrying", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("retries a 503 then succeeds", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(503))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("retries on 429 (rate limited)", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(429))
      .mockResolvedValueOnce(jsonResponse(201, { id: "CAP-1" }))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    expect(res.status).toBe(201)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("gives up after the max retries and returns the last error response", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(500))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    // MAX_RETRIES = 2 → 3 total attempts.
    expect(res.status).toBe(500)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("does NOT retry a 4xx client error (e.g. 422)", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(422, { name: "UNPROCESSABLE" }))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    expect(res.status).toBe(422)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("retries a network timeout (AbortError) then succeeds", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const timeout = Object.assign(new Error("The operation was aborted"), {
      name: "TimeoutError",
    })
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(timeout)
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }))
    global.fetch = fetchMock as any

    const res = await paypalFetchWithRetry("https://api-m.paypal.com/x", {
      method: "POST",
    })

    expect(res.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

describe("paypalFetchWithRetry — network failures, body draining, open breaker", () => {
  const realFetch = global.fetch

  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
    global.fetch = realFetch
  })

  /** Fake 500 whose body exposes only `cancel`, to observe the drain. */
  function erroredResponse(cancel: () => Promise<void>) {
    return {
      ok: false,
      status: 500,
      body: { cancel },
      text: async () => "",
      headers: { get: () => null },
    } as unknown as Response
  }

  it("retries a TypeError('fetch failed') rejection, then rethrows it", async () => {
    // Node's fetch surfaces DNS/socket failures as `TypeError: fetch failed` —
    // the request never reached PayPal, so the replay is safe and wanted.
    const { paypalFetchWithRetry } = await loadModule()
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("fetch failed"))
    global.fetch = fetchMock as any

    const outcome = paypalFetchWithRetry("https://host-a.test/x", {
      method: "POST",
    }).then(
      () => null,
      (e) => e
    )
    await vi.runAllTimersAsync()
    const err = await outcome

    expect(err).toBeInstanceOf(TypeError)
    expect((err as Error).message).toBe("fetch failed")
    // MAX_RETRIES = 2 → 3 total attempts.
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it("drains the body of a retried 5xx response before retrying", async () => {
    const { paypalFetchWithRetry } = await loadModule()
    const cancel = vi.fn(async () => {})
    const fetchMock = vi.fn(async () => erroredResponse(cancel))
    global.fetch = fetchMock as any

    const outcome = paypalFetchWithRetry("https://host-b.test/x", {
      method: "POST",
    })
    await vi.runAllTimersAsync()
    const res = await outcome

    expect(res.status).toBe(500)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    // The two discarded responses (attempts 0 and 1) are drained so their
    // sockets go back to the pool; the returned one is left for the caller.
    expect(cancel.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(cancel).toHaveBeenCalledTimes(2)
  })

  it("does not retry once the circuit breaker opens — rejects with CircuitOpenError", async () => {
    const { paypalFetchWithRetry, CircuitOpenError } = await loadModule()
    const cancel = vi.fn(async () => {})
    const fetchMock = vi.fn(async () => erroredResponse(cancel))
    global.fetch = fetchMock as any

    // First wrapped call: 3 attempts, 3 recorded failures (threshold is 5).
    const first = paypalFetchWithRetry("https://host-c.test/x", {
      method: "POST",
    })
    await vi.runAllTimersAsync()
    expect((await first).status).toBe(500)
    expect(fetchMock).toHaveBeenCalledTimes(3)

    // Second wrapped call: failures 4 and 5 open the breaker; the third
    // attempt is short-circuited with CircuitOpenError, which is NOT retryable
    // (the breaker stays open for 60s — far longer than the retry budget).
    const second = paypalFetchWithRetry("https://host-c.test/x", {
      method: "POST",
    }).then(
      () => null,
      (e) => e
    )
    await vi.runAllTimersAsync()
    const err = await second

    expect(err).toBeInstanceOf(CircuitOpenError)
    expect(fetchMock).toHaveBeenCalledTimes(5)

    // Further calls to the same host reject immediately without touching fetch.
    const third = await paypalFetchWithRetry("https://host-c.test/x", {
      method: "POST",
    }).then(
      () => null,
      (e) => e
    )
    expect(third).toBeInstanceOf(CircuitOpenError)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it("keeps breakers per host — an open breaker does not block another host", async () => {
    const { paypalFetchWithRetry, CircuitOpenError } = await loadModule()
    const fetchMock = vi.fn(async (input: string | URL) => {
      if (String(input).includes("host-d.test")) {
        return erroredResponse(async () => {})
      }
      return jsonResponse(200, { ok: true })
    })
    global.fetch = fetchMock as any

    // Open host-d's breaker with 5 consecutive 500s (two wrapped calls).
    const first = paypalFetchWithRetry("https://host-d.test/x", {})
    await vi.runAllTimersAsync()
    await first
    const second = paypalFetchWithRetry("https://host-d.test/x", {}).then(
      () => null,
      (e) => e
    )
    await vi.runAllTimersAsync()
    expect(await second).toBeInstanceOf(CircuitOpenError)

    // A different host is untouched by host-d's open breaker.
    const res = await paypalFetchWithRetry("https://host-e.test/x", {})
    expect(res.status).toBe(200)
  })
})

describe("paypalFetch circuit breaker", () => {
  const realFetch = global.fetch

  afterEach(() => {
    global.fetch = realFetch
  })

  it("opens after repeated 5xx failures and blocks further calls", async () => {
    const { paypalFetch } = await loadModule()
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(500))
    global.fetch = fetchMock as any

    // Threshold is 5 failures within the window.
    for (let i = 0; i < 5; i++) {
      await paypalFetch("https://api-m.paypal.com/x", { method: "GET" })
    }
    expect(fetchMock).toHaveBeenCalledTimes(5)

    // Next call should be short-circuited by the open breaker (no new fetch).
    await expect(
      paypalFetch("https://api-m.paypal.com/x", { method: "GET" })
    ).rejects.toThrow(/circuit breaker/i)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })
})
