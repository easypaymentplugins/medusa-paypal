import { describe, expect, it, vi } from "vitest"
import { createHash } from "crypto"
import PayPalModuleService from "../src/modules/paypal/service"

/**
 * The public onboarding return_url may only exchange credentials for an
 * onboarding this shop's admin started: the `state` minted with the link must
 * match, be unexpired, and is single use. The environment comes from the
 * stored attempt, never from the query string.
 */

const hash = (s: string) => createHash("sha256").update(s).digest("hex")

function makeService(attempt: Record<string, unknown> | null) {
  const svc: any = Object.create(PayPalModuleService.prototype)
  svc.listPayPalSettings = vi.fn(async () => [
    { id: "set_1", data: { onboarding_attempt: attempt } },
  ])
  svc.saveSettings = vi.fn(async () => ({}))
  return svc as PayPalModuleService & {
    saveSettings: ReturnType<typeof vi.fn>
  }
}

const future = () => new Date(Date.now() + 60_000).toISOString()

describe("consumeOnboardingState", () => {
  it("accepts the matching state once and returns the stored env", async () => {
    const svc = makeService({
      state_hash: hash("good-state"),
      env: "live",
      expires_at: future(),
    })
    await expect(svc.consumeOnboardingState("good-state")).resolves.toBe("live")
    expect(svc.saveSettings).toHaveBeenCalledWith({ onboarding_attempt: null })
  })

  it("rejects a missing or wrong state without clearing the attempt", async () => {
    const svc = makeService({
      state_hash: hash("good-state"),
      env: "live",
      expires_at: future(),
    })
    await expect(svc.consumeOnboardingState(undefined)).resolves.toBeNull()
    await expect(svc.consumeOnboardingState("")).resolves.toBeNull()
    await expect(svc.consumeOnboardingState("attacker")).resolves.toBeNull()
    expect(svc.saveSettings).not.toHaveBeenCalled()
  })

  it("rejects an expired state", async () => {
    const svc = makeService({
      state_hash: hash("old"),
      env: "sandbox",
      expires_at: new Date(Date.now() - 1000).toISOString(),
    })
    await expect(svc.consumeOnboardingState("old")).resolves.toBeNull()
  })

  it("rejects when no onboarding was started", async () => {
    const svc = makeService(null)
    await expect(svc.consumeOnboardingState("anything")).resolves.toBeNull()
  })
})
