'use client'

import React, {useId} from 'react'
import styles from './Select.module.css'
import {cx} from './cx'

interface Props {
  label: string
  value: string
  options: Array<{value: string, label: string}>
  onChange: (value: string) => void
  disabled?: boolean
  id?: string
  className?: string
}

export function Select({label, value, options, onChange, disabled, id, className}: Props) {
  const autoId = useId()
  const selectId = id ?? autoId
  return <div className={cx(styles.field, className)}>
    <label htmlFor={selectId} className={styles.label}>{label}</label>
    <select id={selectId} className={styles.select} value={value} disabled={disabled}
            onChange={e => onChange(e.target.value)}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
}
