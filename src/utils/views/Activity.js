const KINDS = ['전체', '입력', '시나리오', '리스크', '보고서', '메일', '확정', '메모', '알림', '접속'];
const KIND_TONE = {
  입력: 'blue',
  확정: 'green',
  리스크: 'amber',
  보고서: 'accent',
  메일: 'accent',
  알림: 'violet'
};
const csvCell = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
export { KINDS };
export { KIND_TONE };
export { csvCell };
