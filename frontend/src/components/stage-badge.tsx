import { cn } from '@/lib/utils'
import { stageClass, stageLabel, type Stage } from '@/lib/pipeline'

export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        stageClass(stage),
        className,
      )}
    >
      {stageLabel(stage)}
    </span>
  )
}
