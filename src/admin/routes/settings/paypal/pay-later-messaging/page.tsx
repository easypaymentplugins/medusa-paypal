import { Navigate } from "react-router-dom"

/**
 * Legacy route kept so old bookmarks/links keep working; the feature is not
 * exposed in the current tab bar.
 */
export default function PayPalPayLaterMessagingPage() {
  return <Navigate to="/settings/paypal/connection" replace />
}
