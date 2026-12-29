'use client'

import React from "react";
import _ from "lodash";
import {SCALES_FOR_ALL_NOTES, Scale} from "@/lib/music/Scale";
import {Note} from "@/lib/music/Note";
import {Select} from "@/components/ui/Select";
import styles from "./ScalePicker.module.css";

interface Props {
  rootNote: Note
  scale: Scale
  onChange: (rootNote: Note, scale: Scale) => void
}

const OPTIONS = SCALES_FOR_ALL_NOTES.map((ns, i) => ({value: String(i), label: `${ns.note.toString()} ${ns.scale.name}`}))

/** Picks a scale by root and type; shared by the scale and grand-staff pages */
export function ScalePicker({rootNote, scale, onChange}: Props) {
  const index = SCALES_FOR_ALL_NOTES.findIndex(ns => _.isEqual(rootNote, ns.note) && _.isEqual(scale, ns.scale))
  return <div className={styles.settings}>
    <Select label="Scale" value={String(index)} options={OPTIONS}
            onChange={value => {
              const chosen = SCALES_FOR_ALL_NOTES[Number(value)]
              if (chosen) onChange(chosen.note, chosen.scale)
            }}/>
  </div>
}
