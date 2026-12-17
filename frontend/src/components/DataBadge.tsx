import React from 'react'
import type { DataCategory } from '../types/api'

interface Props {
  category: DataCategory | string
  compact?: boolean
}

export const DataBadge: React.FC<Props> = ({ category, compact = false }) => {
  const styles: Record<string, string> = {
    'LIVE DATA': 'bg-[#123B3A] text-[#75B989] border-[#75B989]/40',
    'HISTORICAL DATA': 'bg-[#182A38] text-[#20C9C3] border-[#20C9C3]/40',
    'DEMONSTRATION DATA': 'bg-[#F2B65D]/15 text-[#F2B65D] border-[#F2B65D]/40',
  }

  const dotColors: Record<string, string> = {
    'LIVE DATA': 'bg-[#75B989]',
    'HISTORICAL DATA': 'bg-[#20C9C3]',
    'DEMONSTRATION DATA': 'bg-[#F2B65D]',
  }

  const cls = styles[category] || styles['DEMONSTRATION DATA']
  const dot = dotColors[category] || dotColors['DEMONSTRATION DATA']

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono uppercase tracking-wider ${cls} ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {category}
    </span>
  )
}
