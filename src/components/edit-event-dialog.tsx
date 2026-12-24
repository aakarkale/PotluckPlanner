import { useState } from 'react'
import { DeleteEventDialog } from '@/components/delete-event-dialog'
import { EventFormDialog } from '@/components/event-form-dialog'
import { useUpdateEvent } from '@/hooks/use-potluck'
import type { PotluckEvent } from '@/lib/types'

interface EditEventDialogProps {
  event: PotluckEvent
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

/** Everything a host can change about a potluck, and the way to delete it. */
export function EditEventDialog({ event, open, onOpenChange, onDeleted }: EditEventDialogProps) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const updateEvent = useUpdateEvent(event.slug)

  return (
    <>
      <EventFormDialog
        open={open}
        onOpenChange={onOpenChange}
        event={event}
        pending={updateEvent.isPending}
        onSubmit={(input) =>
          updateEvent.mutate({ id: event.id, input }, { onSuccess: () => onOpenChange(false) })
        }
        onDelete={() => setDeleteOpen(true)}
      />
      <DeleteEventDialog
        event={event}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          onOpenChange(false)
          onDeleted?.()
        }}
      />
    </>
  )
}
