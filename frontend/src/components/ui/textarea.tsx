import * as React from 'react'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-28 w-full min-w-0 resize-y rounded-xl border border-input bg-surface px-3.5 py-3 text-base leading-relaxed text-foreground shadow-xs transition-[border-color,box-shadow] outline-none sm:text-sm',
        'placeholder:text-subtle-foreground',
        'hover:border-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20 focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60',
        'aria-invalid:border-danger aria-invalid:ring-3 aria-invalid:ring-danger/15',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
