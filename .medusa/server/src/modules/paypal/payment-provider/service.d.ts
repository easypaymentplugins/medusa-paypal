import type { AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput } from "@medusajs/framework/types";
import { PayPalProviderBase } from "./base-provider";
/**
 * PayPal wallet (Smart Buttons) payment provider — `pp_paypal_paypal`.
 *
 * The storefront creates and approves the PayPal order through the
 * `/store/paypal/create-order` + `/store/paypal/capture-order` routes; this
 * provider then authorizes/captures/refunds/cancels against the order id
 * stored on the payment session.
 */
declare class PayPalPaymentProvider extends PayPalProviderBase {
    static identifier: string;
    protected readonly sessionPrefix = "pp";
    protected readonly idempotencyPrefix = "pp";
    initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput>;
    updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput>;
    authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput>;
    retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput>;
    getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput>;
    refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput>;
    cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput>;
}
export default PayPalPaymentProvider;
export { PayPalPaymentProvider };
//# sourceMappingURL=service.d.ts.map