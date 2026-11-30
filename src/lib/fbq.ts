// Safe wrapper around the Meta Pixel queue. Never throws, even if the pixel is blocked.
export function trackEvent(
  name: string,
  params?: Record<string, unknown>,
  eventId?: string
): void {
  if (typeof window === 'undefined') return
  try {
    window.fbq?.('track', name, params, eventId ? { eventID: eventId } : undefined)
  } catch {
    // Tracking must never break the site.
  }
}
