'use client'

import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { createPortal } from 'react-dom'
import { RulerIcon, XIcon } from '@phosphor-icons/react'

export interface SizeChartImage {
  url: string
  alt?: string
  width?: number
  height?: number
}

export default function SizeChartModal({
  image,
  productName,
}: {
  image: SizeChartImage
  productName: string
}) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = 'size-chart-title'

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    const previousHtmlOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        return
      }
      if (e.key === 'Tab') {
        const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      document.documentElement.style.overflow = previousHtmlOverflow
      triggerRef.current?.focus()
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="mt-2 inline-flex items-center gap-1.5 text-xs text-gray-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 md:text-sm"
      >
        <RulerIcon size={16} weight="light" />
        Size Chart
      </button>

      {open &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-end justify-center md:items-center md:p-6">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="animate-sheet-up relative flex max-h-[75vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl md:max-h-[85vh] md:max-w-3xl md:rounded-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-black/10 px-5 py-4 md:px-6">
              <h2 id={titleId} className="text-base font-semibold text-gray-900 md:text-lg">
                Size Chart
                <span className="mt-0.5 block text-xs font-normal text-gray-500 md:text-sm">
                  {productName}
                </span>
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close size chart"
                className="-mr-1 -mt-1 rounded-full p-2 text-gray-700 transition-colors hover:bg-gray-100 hover:text-black focus:outline-none focus-visible:ring-2 focus-visible:ring-black"
              >
                <XIcon size={20} weight="light" />
              </button>
            </div>

            <div className="min-h-0 max-h-[calc(75vh-5rem)] flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:max-h-[calc(85vh-5rem)] md:px-6">
              <Image
                src={image.url}
                alt={image.alt || `Size chart for ${productName}`}
                width={image.width || 800}
                height={image.height || 1000}
                sizes="(max-width: 768px) 100vw, 768px"
                className="mx-auto h-auto w-full max-w-full object-contain"
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}
