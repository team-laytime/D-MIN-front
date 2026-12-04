import { useId, useState, useEffect } from "react";
import { precedentConfirmation, situationQuery, precedentQuery } from "../../utils/precedentComparison.js";
import { checksForConstraint, searchPrecedents } from "../../utils/precedent.js";
import { EMPTY_TEXT } from "../../utils/views/SimilarCases.js";
import SimilarCasesView from "./SimilarCasesView.jsx";
import { withStyles } from "../../styles/StyleScope.jsx";
import styles from "./precedents.module.css";
function SimilarCases({
  context,
  reference,
  onReference,
  blocked
}) {
  const selectId = useId();
  const [resource, setResource] = useState({
    status: 'loading',
    index: null
  });
  const [choice, setChoice] = useState('');
  const [diagnosis, setDiagnosis] = useState(false);
  const [confirmedOption, setConfirmedOption] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/precedent-index.json`, {
      signal: controller.signal
    }).then(async response => {
      if (!response.ok) throw new Error('사례 데이터 없음');
      const index = await response.json();
      if (![1, 2].includes(index.formatVersion) || !Array.isArray(index.cases)) throw new Error('사례 데이터 형식 오류');
      if (!controller.signal.aborted) setResource({
        status: 'ready',
        index
      });
    }).catch(() => {
      if (!controller.signal.aborted) setResource({
        status: 'unavailable',
        index: null
      });
    });
    return () => controller.abort();
  }, []);
  const option = context.options.find(entry => entry.id === choice);
  const whole = !option;
  const intent = diagnosis ? 'diagnosis' : option?.intent;
  const confirmation = whole ? onReference && !context.diagnosisOnly ? '현재 대체 선석·순서 변경 권한과 고정·출하 조건 확인' : null : precedentConfirmation(context, option, intent);
  const confirmationKey = whole ? 'situation' : option.id;
  const confirmed = Boolean(confirmation && confirmedOption === confirmationKey);
  const currentChecks = !blocked && option ? checksForConstraint(option.constraint) : [];
  const query = whole ? situationQuery(context, confirmed) : precedentQuery(context, option, intent, confirmed);
  const result = !blocked && resource.index ? searchPrecedents(resource.index, query) : null;
  const message = blocked ? '후보를 다시 계산한 뒤 사례를 비교할 수 있습니다.' : resource.status === 'loading' ? '사례를 불러오는 중입니다.' : resource.status === 'unavailable' ? '이 환경에서 사례 데이터가 준비되지 않았습니다.' : EMPTY_TEXT[result?.status];
  return <SimilarCasesView blocked={blocked} confirmation={confirmation} confirmationKey={confirmationKey} confirmed={confirmed} context={context} currentChecks={currentChecks} diagnosis={diagnosis} message={message} onReference={onReference} option={option} query={query} reference={reference} result={result} selectId={selectId} setChoice={setChoice} setConfirmedOption={setConfirmedOption} setDiagnosis={setDiagnosis} whole={whole} />;
}
export default withStyles(SimilarCases, [styles]);
