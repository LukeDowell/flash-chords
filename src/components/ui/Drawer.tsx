'use client'

import React, {useEffect, useRef} from 'react'
import styles from './Drawer.module.css'
import {cx} from './cx'

interface Props {
  open: boolean
  onClose: () => void
  side?: 'left' | 'right'
  label: string
  children: React.ReactNode
}

/**
 * A side panel on a modal <dialog>: focus is trapped while open, Escape and a tap
 * on the backdrop close it. Children stay mounted while closed.
 */
export function Drawer({open, onClose, side = 'left', label, children}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
      // showModal focuses the first link, which draws a focus ring after a tap; focusing
      // the panel keeps focus inside the dialog without highlighting anything
      panelRef.current?.focus()
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  return <dialog ref={ref} aria-label={label} className={cx(styles.drawer, styles[side])}
                 onCancel={e => {
                   e.preventDefault()
                   onClose()
                 }}
                 onClick={e => {
                   if (e.target === ref.current) onClose()
                 }}>
    <div ref={panelRef} tabIndex={-1} data-drawer-panel="" className={styles.panel}>{children}</div>
  </dialog>
}
