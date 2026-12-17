import React, { useState } from 'react'
import { MoveHorizontal } from 'lucide-react'

interface Props {
  beforeSrc: string
  afterSrc: string
  beforeLabel: string
  afterLabel: string
}

export const BeforeAfterSlider: React.FC<Props> = ({
  beforeSrc,
  afterSrc,
  beforeLabel,
  afterLabel,
}) => {
  const [splitPct, setSplitPct] = useState(50)

  return (
    <div className="space-y-2.5">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-[#A7B8B5]/20 bg-[#0B1724] select-none">
        {/* After image (bottom layer) */}
        <img
          src={afterSrc}
          alt={afterLabel}
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />

        {/* Before image (clipped top layer) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
        >
          <img
            src={beforeSrc}
            alt={beforeLabel}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>

        {/* Vertical divider handle */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[#20C9C3]"
          style={{ left: `${splitPct}%` }}
        >
          <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#20C9C3] bg-[#0B1724]/95 text-[#20C9C3] shadow-lg">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-3 left-3 rounded-md border border-[#A7B8B5]/25 bg-[#0B1724]/90 px-2.5 py-1 font-mono text-[11px] text-[#F1F5F3]">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-3 right-3 rounded-md border border-[#20C9C3]/40 bg-[#0B1724]/90 px-2.5 py-1 font-mono text-[11px] text-[#20C9C3]">
          {afterLabel}
        </span>

        {/* Transparent range input overlay */}
        <input
          type="range"
          min={2}
          max={98}
          value={splitPct}
          onChange={(e) => setSplitPct(Number(e.target.value))}
          aria-label="Before and after comparison slider"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      <div className="flex items-center justify-between text-xs text-[#A7B8B5]">
        <span>Drag slider horizontally to compare observation dates</span>
        <span className="font-mono text-[#20C9C3]">{splitPct}% split</span>
      </div>
    </div>
  )
}
