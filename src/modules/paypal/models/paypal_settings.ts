import { model } from "@medusajs/framework/utils"

/**
 * Plugin settings singleton. All admin-configurable sections
 * (`paypal_settings`, `advanced_card_payments`, `additional_settings`,
 * `api_details`, `onboarding_config`, …) are stored as keys of `data`.
 */
const PayPalSettings = model.define("paypal_settings", {
  id: model.id().primaryKey(),
  data: model.json().nullable(),
})

export default PayPalSettings
