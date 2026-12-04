const PHASE = {
  coming: {
    label: '입항 전',
    tone: 'live'
  },
  waiting: {
    label: '정박지 대기',
    tone: 'warn'
  },
  berthed: {
    label: '접안 중',
    tone: 'ok'
  },
  left: {
    label: '이안',
    tone: 'idle'
  }
};
const PEOPLE = ['스케줄러 A', '이용자 B', '대리점 담당', '3부두 하역 1팀'];
const mentionsOf = text => PEOPLE.filter(p => text.includes(`@${p}`));
export { PHASE };
export { PEOPLE };
export { mentionsOf };
