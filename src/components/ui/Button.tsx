'use client'

import React from 'react'
import styles from './Button.module.css'
import {cx} from './cx'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {variant?: 'filled' | 'outlined' | 'text' | 'icon'}

export function Button({variant = 'outlined', className, type = 'button', ...rest}: Props) {
  return <button type={type} className={cx(styles.button, styles[variant], className)} {...rest}/>
}
