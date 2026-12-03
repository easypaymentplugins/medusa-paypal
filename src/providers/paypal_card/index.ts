import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { PayPalAdvancedCardProvider } from "../../modules/paypal/payment-provider/card-service"

/** Payment-module provider entry for the PayPal Advanced Card Fields provider. */
export default ModuleProvider(Modules.PAYMENT, {
  services: [PayPalAdvancedCardProvider],
})

export { PayPalAdvancedCardProvider }
