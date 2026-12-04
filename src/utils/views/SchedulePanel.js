const GROUPS = [{
  key: 'on',
  label: '현재 작업 중'
}, {
  key: 'next',
  label: '다음 24시간 접안'
}, {
  key: 'later',
  label: '이후'
}, {
  key: 'done',
  label: '완료'
}];
const H72 = 72 * 60;
const tabLabel = pier => pier === 'BUOY' ? '부이' : pier === 'GAS' ? '가스' : `${pier}부두`;
export { GROUPS };
export { H72 };
export { tabLabel };
