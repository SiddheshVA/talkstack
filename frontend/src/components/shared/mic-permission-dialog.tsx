import { Keyboard, Mic, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface MicPermissionDialogProps {
  open: boolean
  onAllow: () => void
  onTypeInstead: () => void
  onOpenChange: (open: boolean) => void
}

/** Shown once, before the first recording: why the browser is about to ask for the microphone. */
export function MicPermissionDialog({
  open,
  onAllow,
  onTypeInstead,
  onOpenChange,
}: MicPermissionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <span className="mb-1 grid size-11 place-items-center rounded-xl bg-coral-soft text-coral-strong">
            <Mic className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>Answer with your voice</DialogTitle>
          <DialogDescription>
            Your browser will ask to use your microphone. Speaking is the best practice, and you can still
            edit the text before you send it.
          </DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3 text-sm">
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-teal-strong" aria-hidden="true" />
            <span>
              Your browser turns speech into text (in Chrome and Edge this uses their online speech service).
              TalkStack only receives the text, never a recording.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <Keyboard className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span>Prefer not to? You can type every answer instead.</span>
          </li>
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onTypeInstead}>
            Type instead
          </Button>
          <Button variant="coral" onClick={onAllow}>
            <Mic aria-hidden="true" /> Use my microphone
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
