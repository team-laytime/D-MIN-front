import { post } from './client.js';

/** CONTRACT-13. 계약 담당에게 계획 조건의 계약 값 확인을 요청한다(받은메일함으로 감). dealId는 값 출처가 계약 거래일 때만 */
export const requestContractCheck = body => post('/contract-check-requests', body);
