import { NextResponse } from 'next/server'
import { client } from '@/lib/sanity'
import { urlFor } from '@/sanity/lib/sanity'

// Always render per request; CDN caching is handled by the Cache-Control header below.
// (Also keeps the route compatible with Next.js configs that enable cacheComponents.)
export const dynamic = 'force-dynamic'

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://thrivers.pk').replace(/\/+$/, '')

// "Chitral Special" is an origin value on products (not a category name).
// This is the same filter the site uses to separate Chitral Special from Thrivers Products.
// Using product.origin also avoids pulling regular Thrivers Products that share a category.
const CHITRAL_PRODUCTS_QUERY = `*[_type == "product" && coalesce(origin, "thrivers") == "chitral_special"] | order(name asc) {
  _id,
  name,
  "slug": slug.current,
  description,
  price,
  compareAtPrice,
  stock,
  stockQuantity,
  sizes,
  unavailableSizes,
  "images": images[] {
    asset,
    "url": asset->url,
    "width": asset->metadata.dimensions.width,
    "height": asset->metadata.dimensions.height
  }
}`

type SanityImage = {
  asset?: unknown
  url?: string | null
  width?: number | null
  height?: number | null
}

type FeedProduct = {
  _id?: string
  name?: string | null
  slug?: string | null
  description?: unknown
  price?: number | null
  compareAtPrice?: number | null
  stock?: string | null
  stockQuantity?: number | null
  sizes?: string[] | null
  unavailableSizes?: string[] | null
  images?: SanityImage[] | null
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip Control chars that are illegal in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
}

function truncate(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value
}

// Sanity descriptions are Portable Text arrays. Flatten them to readable plain text.
function portableTextToPlainText(input: unknown): string {
  if (typeof input === 'string') return input
  if (!Array.isArray(input)) return ''

  const lines: string[] = []
  for (const block of input) {
    if (!block || typeof block !== 'object') continue
    const node = block as { _type?: string; children?: unknown[]; listItem?: string }
    if (node._type !== 'block' || !Array.isArray(node.children)) continue

    const text = node.children
      .map((child) => {
        if (!child || typeof child !== 'object') return ''
        const span = child as { text?: unknown }
        return typeof span.text === 'string' ? span.text : ''
      })
      .join('')
      .trim()

    if (text) lines.push(node.listItem ? `• ${text}` : text)
  }
  return lines.join('\n').trim()
}

// Build an absolute, >= 500x500, jpg Sanity image URL using the site's urlFor builder.
function imageLink(image: SanityImage | undefined | null): string | null {
  if (!image) return null
  if ((image.width != null && image.width < 500) || (image.height != null && image.height < 500)) {
    return null
  }

  let url: string | null = null
  try {
    if (image.asset) {
      url = urlFor(image as Parameters<typeof urlFor>[0]).width(1080).format('jpg').fit('max').url()
    } else if (image.url) {
      url = `${image.url.split('?')[0]}?w=1080&q=85&fm=jpg&fit=max`
    }
  } catch {
    url = null
  }

  if (!url) return null
  return url.startsWith('//') ? `https:${url}` : url
}

function formatPrice(price: number): string {
  return `${price.toFixed(2)} PKR`
}

function normalizeSize(size: string): string {
  return size.trim()
}

function sizeIdPart(size: string): string {
  return (
    normalizeSize(size)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'size'
  )
}

function publicUrl(slug: string): string {
  // The real product route is /product/[slug] (singular). /products/... is a 404.
  return `${SITE_URL}/product/${encodeURIComponent(slug)}`
}

function buildItem(product: FeedProduct, size?: string): string | null {
  const title = truncate((product.name || '').trim(), 150)
  const slug = (product.slug || '').trim()
  const baseId = (product._id || '').trim()

  // Skip products missing a required field instead of crashing.
  if (!title || !slug || !baseId) return null

  const images = (product.images || [])
    .map((image) => imageLink(image))
    .filter((url): url is string => !!url)
  if (images.length === 0) return null

  const price = Number(product.price)
  if (!Number.isFinite(price) || price <= 0) return null

  const compareAt = Number(product.compareAtPrice)
  const hasSale = Number.isFinite(compareAt) && compareAt > price

  const id = size ? `${baseId}-${sizeIdPart(size)}` : baseId
  const description = truncate(portableTextToPlainText(product.description) || title, 5000)

  const soldOut =
    product.stock === 'out_of_stock' ||
    product.stock === 'sold_out' ||
    product.stockQuantity === 0
  const sizeUnavailable =
    !!size && (product.unavailableSizes || []).some((value) => normalizeSize(value) === normalizeSize(size))
  const availability = soldOut || sizeUnavailable ? 'out of stock' : 'in stock'

  const lines: string[] = [
    '<item>',
    `  <g:id>${escapeXml(id)}</g:id>`,
    `  <g:title>${escapeXml(title)}</g:title>`,
    `  <g:description>${escapeXml(description)}</g:description>`,
    `  <g:link>${escapeXml(publicUrl(slug))}</g:link>`,
    `  <g:image_link>${escapeXml(images[0])}</g:image_link>`,
  ]

  for (const extra of images.slice(1, 11)) {
    lines.push(`  <g:additional_image_link>${escapeXml(extra)}</g:additional_image_link>`)
  }

  lines.push(
    `  <g:price>${formatPrice(hasSale ? compareAt : price)}</g:price>`,
  )
  if (hasSale) {
    lines.push(`  <g:sale_price>${formatPrice(price)}</g:sale_price>`)
  }

  if (size) {
    lines.push(
      `  <g:item_group_id>${escapeXml(baseId)}</g:item_group_id>`,
      `  <g:size>${escapeXml(normalizeSize(size))}</g:size>`,
    )
  }

  lines.push(
    `  <g:availability>${availability}</g:availability>`,
    '  <g:condition>new</g:condition>',
    '  <g:brand>Thrivers</g:brand>',
    '  <g:product_type>Chitral Special</g:product_type>',
    '</item>',
  )

  return lines.join('\n')
}

function buildFeed(products: FeedProduct[]): string {
  const items: string[] = []

  for (const product of products) {
    const sizes = Array.from(
      new Set((product.sizes || []).map(normalizeSize).filter(Boolean)),
    )

    if (sizes.length === 0) {
      const item = buildItem(product)
      if (item) items.push(item)
      continue
    }

    for (const size of sizes) {
      const item = buildItem(product, size)
      if (item) items.push(item)
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Thrivers PK - Chitral Special</title>
    <link>${escapeXml(SITE_URL)}</link>
    <description>Products from the Chitral Special collection at Thrivers PK.</description>
    <language>en-PK</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items.length > 0 ? items.join('\n') : '    <!-- No Chitral Special products available -->'}
  </channel>
</rss>
`
}

export async function GET() {
  let products: FeedProduct[] = []

  try {
    products = await client.fetch<FeedProduct[]>(CHITRAL_PRODUCTS_QUERY)
  } catch (error) {
    console.error('[feed.xml] Failed to fetch Chitral Special products from Sanity:', error)
    return new NextResponse('Failed to generate product feed', {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  return new NextResponse(buildFeed(products), {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
