import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartItem {
  id: string
  name: string
  price: number
  quantity: number
  color?: string
  size?: string
  images?: string[]
}

interface CartState {
  items: CartItem[]
  isOpen: boolean
  addItem: (item: CartItem) => void
  removeItem: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  clearCart: () => void
  toggleCart: () => void
}

// skipHydration keeps server and first client render identical; CartHydrator
// restores the saved cart after mount so a refresh on /checkout doesn't empty it.
export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      isOpen: false,

      addItem: (item) => set((state) => {
        const existing = state.items.find(i => i.id === item.id && i.color === item.color && i.size === item.size)
        if (existing) {
          return { items: state.items.map(i => i.id === item.id ? { ...i, quantity: i.quantity + item.quantity } : i) }
        }
        return { items: [...state.items, item] }
      }),

      removeItem: (id) => set((state) => ({ items: state.items.filter(i => i.id !== id) })),

      updateQuantity: (id, quantity) => set((state) => ({ items: state.items.map(i => i.id === id ? { ...i, quantity } : i) })),

      clearCart: () => set({ items: [] }),

      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),
    }),
    {
      name: 'thrivers_cart',
      version: 1,
      skipHydration: true,
      partialize: (state) => ({ items: state.items }),
    }
  )
)
