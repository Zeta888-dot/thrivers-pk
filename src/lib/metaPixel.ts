// Safe, SSR-safe wrappers around the Meta Pixel queue.
// Every function is guarded and never throws, even if the pixel is blocked.

export type TrackedProduct = {
  id: string
  name: string
  price: number
  category?: string
  quantity?: number
}

type FbqFn = (...args: unknown[]) => void

declare global {
  interface Window {
    fbq?: FbqFn
  }
}

const CURRENCY = 'PKR'

// Deliberately 'product_group': content_ids are the Sanity product _id, which is
// exactly g:item_group_id in /feed.xml, so events match the catalog items.
const CONTENT_TYPE = 'product_group'

function quantityOf(product: TrackedProduct): number {
  return typeof product.quantity === 'number' && product.quantity > 0 ? product.quantity : 1
}

function toContents(products: TrackedProduct[]) {
  return products.map((product) => ({
    id: product.id,
    quantity: quantityOf(product),
    item_price: product.price,
  }))
}

function subtotalOf(products: TrackedProduct[]): number {
  return products.reduce((sum, product) => sum + product.price * quantityOf(product), 0)
}

function totalItemsOf(products: TrackedProduct[]): number {
  return products.reduce((sum, product) => sum + quantityOf(product), 0)
}

function firstCategoryOf(products: TrackedProduct[]): string | undefined {
  return products.find((product) => product.category)?.category
}

function emit(event: string, params: Record<string, unknown>, eventId?: string): void {
  if (typeof window === 'undefined') return
  try {
    window.fbq?.('track', event, params, eventId ? { eventID: eventId } : undefined)
  } catch {
    // Tracking must never break the site.
  }
}

/** ViewContent — fires once per product page load. */
export function trackViewContent(product: TrackedProduct): void {
  if (!product?.id) return
  const params: Record<string, unknown> = {
    content_ids: [product.id],
    content_type: CONTENT_TYPE,
    content_name: product.name,
    value: product.price * quantityOf(product),
    currency: CURRENCY,
  }
  if (product.category) params.content_category = product.category
  emit('ViewContent', params)
}

/** AddToCart — only after a real add, with the selected quantity. */
export function trackAddToCart(product: TrackedProduct): void {
  if (!product?.id) return
  const quantity = quantityOf(product)
  const params: Record<string, unknown> = {
    content_ids: [product.id],
    content_type: CONTENT_TYPE,
    content_name: product.name,
    contents: toContents([product]),
    num_items: quantity,
    value: product.price * quantity,
    currency: CURRENCY,
  }
  if (product.category) params.content_category = product.category
  emit('AddToCart', params)
}

/** InitiateCheckout — only when checkout opens with at least one item. */
export function trackInitiateCheckout(items: TrackedProduct[], value?: number): void {
  const products = (items || []).filter((item) => item && item.id)
  if (products.length === 0) return
  const params: Record<string, unknown> = {
    content_ids: products.map((item) => item.id),
    content_type: CONTENT_TYPE,
    contents: toContents(products),
    num_items: totalItemsOf(products),
    value: typeof value === 'number' && value >= 0 ? value : subtotalOf(products),
    currency: CURRENCY,
  }
  const category = firstCategoryOf(products)
  if (category) params.content_category = category
  emit('InitiateCheckout', params)
}

/** Purchase — only after a confirmed order. Pass the order id to dedupe. */
export function trackPurchase(items: TrackedProduct[], total?: number, orderId?: string): void {
  const products = (items || []).filter((item) => item && item.id)
  if (products.length === 0) return
  const params: Record<string, unknown> = {
    content_ids: products.map((item) => item.id),
    content_type: CONTENT_TYPE,
    contents: toContents(products),
    num_items: totalItemsOf(products),
    value: typeof total === 'number' && total >= 0 ? total : subtotalOf(products),
    currency: CURRENCY,
  }
  const category = firstCategoryOf(products)
  if (category) params.content_category = category
  emit('Purchase', params, orderId || undefined)
}
