'use client'

import React from 'react'
import styles from './Alert.module.css'
import {cx} from './cx'

export function Alert({tone = 'info', children}: {tone?: 'info' | 'success', children: React.ReactNode}) {
  return <div role="status" className={cx(styles.alert, styles[tone])}>{children}</div>
}
