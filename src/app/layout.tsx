'use client'

import '@/styles/globals.css'
import React from "react";
import AppDrawer from "@/components/app-drawer/AppDrawer";
import {Roboto} from "next/font/google";

type Props = {
  children?: React.ReactNode
}

const roboto = Roboto({
  weight: ['300', '400', '500', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-roboto',
})

export default function RootLayout({children}: Props) {
  return (
    <html lang="en">
    <body className={roboto.variable}>
    <AppDrawer>{children}</AppDrawer>
    </body>
    </html>
  )
}
