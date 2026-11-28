import HomeClient from '@/components/HomeClient'
import { freshClient } from '@/lib/sanity'
import { chitralContentQuery } from '@/lib/queries'

type Line = 'thrivers' | 'chitral_special'

// Default line (aur uska fallback) server par decide hota hai — client ko ready prop milta hai,
// isliye pehle render se hi sahi card selected hota hai aur hydration flicker nahi hota.
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ line?: string | string[] }>
}) {
  const { line } = await searchParams
  const requested = Array.isArray(line) ? line[0] : line
  let initialLine: Line =
    requested === 'thrivers' || requested === 'chitral_special' ? requested : 'chitral_special'

  if (initialLine === 'chitral_special') {
    try {
      const counts = await freshClient.fetch<{ categories: number; products: number }>(
        chitralContentQuery
      )
      if (!counts?.categories || !counts?.products) initialLine = 'thrivers'
    } catch {
      initialLine = 'thrivers'
    }
  }

  return <HomeClient initialLine={initialLine} />
}
