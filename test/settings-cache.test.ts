import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  SETTINGS_CACHE_TTL_MS,
  getCachedSettings,
  setCachedSettings,
  invalidateSettingsCache,
} from "../src/modules/paypal/utils/settings-cache"

/**
 * Short-TTL in-process cache for the plugin-settings singleton. The cache is
 * module-level state shared across tests, so every test starts from a clean
 * slate (invalidateSettingsCache) and uses fake timers to control expiry.
 */

describe("settings-cache", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    invalidateSettingsCache()
  })

  afterEach(() => {
    invalidateSettingsCache()
    vi.useRealTimers()
  })

  it("returns null for a key that was never set", () => {
    expect(getCachedSettings("missing")).toBeNull()
  })

  it("returns the stored value after setCachedSettings", () => {
    const value = { apiDetails: { currency_code: "EUR" } }
    setCachedSettings("settings", value)
    expect(getCachedSettings("settings")).toBe(value)
  })

  it("expires an entry once SETTINGS_CACHE_TTL_MS has elapsed", () => {
    setCachedSettings("settings", "v1")

    // Just inside the TTL the value is still served…
    vi.advanceTimersByTime(SETTINGS_CACHE_TTL_MS - 1)
    expect(getCachedSettings("settings")).toBe("v1")

    // …and exactly at the TTL it is gone.
    vi.advanceTimersByTime(1)
    expect(getCachedSettings("settings")).toBeNull()
  })

  it("invalidateSettingsCache clears every key", () => {
    setCachedSettings("a", 1)
    setCachedSettings("b", 2)

    invalidateSettingsCache()

    expect(getCachedSettings("a")).toBeNull()
    expect(getCachedSettings("b")).toBeNull()
  })

  it("keeps different keys independent", () => {
    setCachedSettings("service-view", { shape: "service" })
    setCachedSettings("resolver-view", { shape: "resolver" })

    expect(getCachedSettings("service-view")).toEqual({ shape: "service" })
    expect(getCachedSettings("resolver-view")).toEqual({ shape: "resolver" })

    // Re-setting one key does not touch the other.
    setCachedSettings("service-view", { shape: "service-2" })
    expect(getCachedSettings("resolver-view")).toEqual({ shape: "resolver" })
    expect(getCachedSettings("service-view")).toEqual({ shape: "service-2" })
  })
})
