import { Alert } from '@blueprintjs/core';
import EditDialog from './EditDialog.jsx';
export default function EditorDialogs({
  spec,
  del,
  tz,
  onClose,
  onSubmit,
  onConfirmDelete,
  onCancelDelete
}) {
  return <>
    {spec && <EditDialog spec={spec} tz={tz} onClose={onClose} onSubmit={onSubmit} />}
    <Alert isOpen={!!del} intent="danger" icon="trash" confirmButtonText="삭제" cancelButtonText="취소" canEscapeKeyCancel canOutsideClickCancel onConfirm={onConfirmDelete} onCancel={onCancelDelete}>
      {del && <p>{del.label}을(를) 삭제합니다. 원래 판독 결과는 그대로 남고, 삭제도 수정 이력에 남습니다.</p>}
    </Alert>
  </>;
}
