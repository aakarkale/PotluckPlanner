import { BellOff, Link2Off, Trash2, Undo2 } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useDeleteEvent } from '@/hooks/use-potluck'
import type { PotluckEvent } from '@/lib/types'

const WHAT_HAPPENS = [
  [Link2Off, 'The link stops working right away. Guests can’t see the potluck or its dishes.'],
  [BellOff, 'Guests don’t get a message about it, so let them know yourself.'],
  [Undo2, 'For 2 weeks, you can restore it from your dashboard, with the same link and every dish.'],
  [Trash2, 'After 2 weeks, it’s deleted for good and can’t be brought back.'],
] as const

interface DeleteEventDialogProps {
  event: PotluckEvent
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

/** Says what deleting does before doing it. */
export function DeleteEventDialog({ event, open, onOpenChange, onDeleted }: DeleteEventDialogProps) {
  const deleteEvent = useDeleteEvent(event, () => {
    onOpenChange(false)
    onDeleted?.()
  })

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {event.name}?</AlertDialogTitle>
        </AlertDialogHeader>
        <AlertDialogDescription asChild>
          <ul className="grid gap-3">
            {WHAT_HAPPENS.map(([Icon, text]) => (
              <li key={text} className="flex gap-3">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
                {text}
              </li>
            ))}
          </ul>
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={deleteEvent.isPending}
            onClick={(click) => {
              // Stays open until it has worked, so a failure is not mistaken
              // for a deleted potluck.
              click.preventDefault()
              deleteEvent.mutate()
            }}
          >
            Delete potluck
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
