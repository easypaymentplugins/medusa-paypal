/** PayPal REST API origin: production for `"live"`, sandbox otherwise. */
export function getPayPalApiBase(environment: string): string {
  return environment === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com"
}
