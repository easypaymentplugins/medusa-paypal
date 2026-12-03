import { model } from "@medusajs/framework/utils"

/**
 * Named operational counter (`data.count`, `data.last_recorded_at`, plus any
 * merged metadata). Upserted atomically — see `utils/metrics.ts`.
 */
const PayPalMetric = model.define("paypal_metric", {
  id: model.id().primaryKey(),
  name: model.text().unique(),
  data: model.json().default({}),
})

export default PayPalMetric
