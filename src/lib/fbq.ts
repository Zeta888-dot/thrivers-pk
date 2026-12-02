// Safe wrapper around the Meta Pixel queue. Never throws, even if the pixel is blocked.
export type Fbq = (...args: unknown[]) => void

declare global {
  interface Window {
    fbq?: Fbq
  }
}

export interface FbqContent {
  id: string
  quantity: number
}

export interface ViewContentParams {
  content_ids: string[]
  content_type: 'product_group'
  content_name: string
  value: number
  currency: 'PKR'
}

export interface AddToCartParams extends ViewContentParams {
  contents?: FbqContent[]
}

export interface PurchaseParams {
  content_ids: string[]
  content_type: 'product_group'
  contents: FbqContent[]
  value: number
  currency: 'PKR'
  num_items?: number
  eventId?: string
}

export function trackEvent(
  name: string,
  params?: object,
  eventId?: string
): void {
  if (typeof window === 'undefined') return
  try {
    window.fbq?.('track', name, params, eventId ? { eventID: eventId } : undefined)
  } catch {
    // Tracking must never break the site.
  }
}

// content_ids use the Sanity product _id so events match g:item_group_id in /feed.xml.
export function trackViewContent(params: ViewContentParams): void {
  trackEvent('ViewContent', params)
}

export function trackAddToCart(params: AddToCartParams): void {
  trackEvent('AddToCart', params)
}

export function trackPurchase(params: PurchaseParams): void {
  const { eventId, ...payload } = params
  trackEvent('Purchase', payload, eventId)
}
