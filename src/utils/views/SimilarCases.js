import { money } from "../time.js";
const DECISION = {
  select: '모의 선택',
  hold: '보류',
  recalculate: '재계산'
};
const EMPTY_TEXT = {
  action_unconfirmed: '현재 계획에서 이 조치를 적용할 수 있는지 확인하면 사례를 볼 수 있습니다.',
  no_match: '비교할 수 있는 과거 상황이 없습니다. 현재 조건과 리스크를 직접 확인하십시오.',
  missing_query_context: '검색에 필요한 상황 정보가 부족합니다.',
  situation_index_required: '전체 상황 비교용 사례 데이터가 필요합니다. 개별 조건 검색은 사용할 수 있습니다.'
};
const describeValue = (value, unit) => typeof value === 'number' ? `${value.toLocaleString('ko-KR')}${unit ?? ''}` : value;
const extraCost = row => row.extraCents == null ? '비교 제외' : row.extraCents === 0 ? '최저' : `+${money(row.extraCents)}${row.extraPct == null ? ' (비율 산출 불가)' : ` (+${row.extraPct}%)`}`;
export { DECISION };
export { EMPTY_TEXT };
export { describeValue };
export { extraCost };
