import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { PayPalPaymentProvider } from "../../modules/paypal/payment-provider/service"

/** Payment-module provider entry for the PayPal wallet (Smart Buttons) provider. */
export default ModuleProvider(Modules.PAYMENT, {
  services: [PayPalPaymentProvider],
})

export { PayPalPaymentProvider }
