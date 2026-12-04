import { useState } from 'react'

export default function useEditor(apply) {
  const [spec, setSpec] = useState(null)
  const [del, setDel] = useState(null)
  return {
    edit: setSpec,
    remove: setDel,
    dialogProps: {
      spec, del,
      onClose: () => setSpec(null),
      onSubmit: async (changed, reason) => { await apply(spec.make(changed, reason)); setSpec(null) },
      onConfirmDelete: () => { apply([del.edit]); setDel(null) },
      onCancelDelete: () => setDel(null),
    },
  }
}
