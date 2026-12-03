import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import PayPalPaymentProvider from "./service"
import PayPalAdvancedCardProvider from "./card-service"

/**
 * Convenience entry that registers both PayPal providers at once. The
 * `providers/paypal` and `providers/paypal_card` entries register them
 * individually for hosts that want only one.
 */
export default ModuleProvider(Modules.PAYMENT, {
  services: [PayPalPaymentProvider, PayPalAdvancedCardProvider],
})

export { PayPalPaymentProvider, PayPalAdvancedCardProvider }
