const FORM = {
  pdf: 'PDF',
  eml: '메일 (eml)',
  txt: '텍스트',
  paste: '메일 붙여 넣기'
};
const SORTS = {
  received_at: '접수일',
  claimed_cents: '청구액',
  recalculated_cents: '계약 기준 금액',
  diff_cents: '차액'
};
const norm = s => s.toLowerCase().replace(/\s+/g, '');
export { FORM };
export { SORTS };
export { norm };
