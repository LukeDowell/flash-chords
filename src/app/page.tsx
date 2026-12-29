'use client'

import React from "react";
import {Chord} from "@/lib/music/Chord";
import {getKey} from "@/lib/music/Circle";
import PracticePage from "@/components/practice/PracticePage";
import styles from "./page.module.css";

export default function HomePage() {
  const initialChord = new Chord("Db", 'Major')
  const initialKey = getKey('Db', 'Major')

  return (
    <main className={styles.root}>
      <PracticePage initialChord={initialChord} initialKey={initialKey}/>
    </main>
  )
}
