import React, { useEffect, useState } from "react"
import { adminFetch } from "../_utils/adminFetch"

type Notice = {
  code: string
  level: "error" | "warning"
  message: string
}

type MerchantStatusResponse = {
  available?: boolean
  notices?: Notice[]
}

const URL_RE = /(https?:\/\/[^\s]+[^\s.,!?])/g

/** Render a notice, turning the PayPal URLs in it into links. */
function NoticeText({ message }: { message: string }) {
  const parts = message.split(URL_RE)
  return (
    <>
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {part}
          </a>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  )
}

/**
 * Warnings about the connected PayPal account, from PayPal's seller onboarding
 * status: unconfirmed email, payments not receivable, PayPal payments or
 * Advanced Card payments not enabled. Renders nothing while loading, when the
 * seller is not connected, when the status cannot be read, and when every
 * check passes.
 *
 * `only` narrows the notices to the ones a page cares about; `reloadKey`
 * re-fetches when it changes (e.g. after connecting).
 */
export default function MerchantStatusNotices({
  environment,
  only,
  reloadKey,
}: {
  environment?: "sandbox" | "live"
  only?: string[]
  reloadKey?: string | number
}) {
  const [notices, setNotices] = useState<Notice[]>([])

  useEffect(() => {
    let cancelled = false
    setNotices([])
    ;(async () => {
      try {
        const json = await adminFetch<MerchantStatusResponse>(
          "/admin/paypal/merchant-status",
          environment ? { query: { environment } } : {}
        )
        if (cancelled) return
        setNotices(Array.isArray(json?.notices) ? json.notices : [])
      } catch {
        // The warnings are advisory: never break the page over them.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [environment, reloadKey])

  const visible = only
    ? notices.filter((notice) => only.includes(notice.code))
    : notices
  if (visible.length === 0) return null

  return (
    <div className="flex flex-col gap-2" data-testid="paypal-merchant-notices">
      {visible.map((notice) => (
        <div
          key={notice.code}
          role="alert"
          className="rounded border p-3 text-sm"
          // Colors are inline: the admin's stylesheet only carries the utility
          // classes Medusa itself uses, so an amber/red palette class may not
          // exist there.
          style={
            notice.level === "error"
              ? {
                  background: "#fef2f2",
                  borderColor: "#fecaca",
                  color: "#b91c1c",
                }
              : {
                  background: "#fffbeb",
                  borderColor: "#fde68a",
                  color: "#92400e",
                }
          }
        >
          <NoticeText message={notice.message} />
        </div>
      ))}
    </div>
  )
}
