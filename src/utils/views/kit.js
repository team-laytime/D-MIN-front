const PLAN_STEPS = ['계획 조건', '후보 비교·확정', '확정 통보 메일'];
const riskTone = state => state === '해당' ? 'warn' : state === '판단 불가' ? 'unknown' : 'ok';
export { PLAN_STEPS };
export { riskTone };
