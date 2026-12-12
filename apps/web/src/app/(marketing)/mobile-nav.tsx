'use client'

import { useRef, type ReactNode } from 'react'
import styles from './home.module.css'

export function MobileNav({ label, children }: { label: string; children: ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null)
  const toggle = useRef<HTMLElement>(null)

  function closeMenu() {
    if (!menu.current?.open) return
    menu.current.open = false
    toggle.current?.focus()
  }

  return (
    <details
      className={styles.menu}
      ref={menu}
      onKeyDown={(event) => {
        if (event.key === 'Escape') closeMenu()
      }}
    >
      <summary ref={toggle} aria-label={label}>
        <span aria-hidden="true">☰</span>
      </summary>
      <nav
        aria-label={label}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) closeMenu()
        }}
      >
        {children}
      </nav>
    </details>
  )
}
