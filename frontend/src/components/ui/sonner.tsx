import type * as React from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'
import { CircleCheck, Info, TriangleAlert, OctagonX, Loader2 } from 'lucide-react'
import { useTheme } from '@/lib/theme'

function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4 text-teal-strong" />,
        info: <Info className="size-4 text-info" />,
        warning: <TriangleAlert className="size-4 text-amber-strong" />,
        error: <OctagonX className="size-4 text-danger" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as React.CSSProperties
      }
      toastOptions={{ classNames: { toast: 'shadow-md! font-sans', description: 'text-muted-foreground!' } }}
      {...props}
    />
  )
}

export { Toaster }
