import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type PayPalModuleService from "../../../../modules/paypal/service"

/**
 * GET /admin/paypal/merchant-status[?environment=sandbox|live][&refresh=1]
 *
 * Whether the connected seller can receive payments, per PayPal's seller
 * onboarding status: confirmed email, payments receivable, PayPal payments and
 * Advanced Card payments — plus the notices to show the merchant when a check
 * fails. Cached for a few minutes; `refresh=1` forces a new lookup.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const paypal = req.scope.resolve<PayPalModuleService>("paypal_onboarding")

    const q = (req.query || {}) as Record<string, any>
    const envParam = (q.environment || q.env) as string | undefined
    const env =
      envParam === "live"
        ? "live"
        : envParam === "sandbox"
          ? "sandbox"
          : undefined
    const refresh = q.refresh === "1" || q.refresh === "true"

    return res.json(await paypal.getMerchantStatus(env, { refresh }))
  } catch (e: unknown) {
    console.error(
      "[PayPal] merchant-status GET failed:",
      e instanceof Error ? e.message : e
    )
    return res
      .status(500)
      .json({ message: "Failed to retrieve PayPal seller status" })
  }
}
