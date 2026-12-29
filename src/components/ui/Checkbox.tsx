'use client'

import React from 'react'
import styles from './Checkbox.module.css'

interface Props {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function Checkbox({label, checked, onChange, disabled}: Props) {
  return <label className={styles.checkbox}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)}/>
    <span>{label}</span>
  </label>
}
