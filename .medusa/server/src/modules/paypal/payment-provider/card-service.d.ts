import type { AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput, UpdatePaymentInput, UpdatePaymentOutput } from "@medusajs/framework/types";
import { PayPalProviderBase } from "./base-provider";
/**
 * PayPal Advanced (hosted) Card Fields payment provider —
 * `pp_paypal_card_paypal_card`.
 *
 * Shares the order-based flow of the wallet provider but adds admin-configured
 * card-brand restrictions and 3-D Secure handling. Card orders are created
 * with a `payment_source.card` verification method (see create-order).
 */
declare class PayPalAdvancedCardProvider extends PayPalProviderBase {
    static identifier: string;
    protected readonly sessionPrefix = "pp_card";
    protected readonly idempotencyPrefix = "pp-card";
    initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput>;
    updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput>;
    authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput>;
    cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput>;
    refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput>;
    retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput>;
    getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput>;
}
export default PayPalAdvancedCardProvider;
export { PayPalAdvancedCardProvider };
//# sourceMappingURL=card-service.d.ts.map