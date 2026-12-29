'use client'

import React from 'react'
import styles from './Chip.module.css'
import {cx} from './cx'

type Tone = 'neutral' | 'held' | 'missing' | 'wrong'
type Props = React.HTMLAttributes<HTMLSpanElement> & {label: string, tone?: Tone}

/** A small note label. Each tone differs in fill or marker as well as color */
export function Chip({label, tone = 'neutral', className, ...rest}: Props) {
  return <span data-tone={tone} className={cx(styles.chip, styles[tone], className)} {...rest}>{label}</span>
}
