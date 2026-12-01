'use client'

import { useEffect } from 'react'
import { useCartStore } from '@/store/cartStore'

// Restores the persisted cart after hydration. Renders nothing.
export default function CartHydrator() {
  useEffect(() => {
    void useCartStore.persist.rehydrate()
  }, [])
  return null
}
