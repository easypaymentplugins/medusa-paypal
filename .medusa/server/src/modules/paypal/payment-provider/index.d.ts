import PayPalPaymentProvider from "./service";
import PayPalAdvancedCardProvider from "./card-service";
/**
 * Convenience entry that registers both PayPal providers at once. The
 * `providers/paypal` and `providers/paypal_card` entries register them
 * individually for hosts that want only one.
 */
declare const _default: import("@medusajs/types").ModuleProviderExports;
export default _default;
export { PayPalPaymentProvider, PayPalAdvancedCardProvider };
//# sourceMappingURL=index.d.ts.map