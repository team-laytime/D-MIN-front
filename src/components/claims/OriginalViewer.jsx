import { useEffect, useState } from "react";
import DocViewer from "../contracts/DocViewer.jsx";
import { findQuoteInText } from "../../utils/contract.js";
import { lineWith } from "../../utils/views/ClaimReview.js";
// 청구 검토의 「원본 보기」: 원본 파일을 받아 글자 파일이면 근거를 칠해 그 자리로, PDF · 그림은 근거 쪽을 연다(계약 화면 DocViewer를 그대로 쓴다).
// quote = 엔진이 준 근거 문장, finds = 위치를 몰라 글자로 찾을 값들(합계 칸) → 찾으면 「자동으로 찾은 위치」
function OriginalViewer({
  url,
  name,
  title,
  page,
  quote,
  finds,
  pages,
  pageUrl,
  boxes,
  onClose
}) {
  // 쪽 그림이 있는 문서(C/P)는 계약 화면처럼 쪽 그림 위에 근거 상자를 칠해 그 쪽 · 그 자리로 연다
  const paged = Boolean(pages && pageUrl && boxes?.length);
  const [file, setFile] = useState(paged ? {
    pages
  } : undefined);
  useEffect(() => {
    if (paged) return;
    let live = true,
      blobUrl = null;
    fetch(url).then(async res => {
      if (!res.ok) throw new Error(String(res.status));
      if ((res.headers.get('content-type') ?? '').startsWith('text/')) return {
        text: await res.text()
      };
      // 서버 응답은 X-Frame-Options: DENY라 iframe에 주소를 바로 넣으면 막힌다 → 받은 파일을 blob 주소로 띄운다(#page=)
      blobUrl = URL.createObjectURL(await res.blob());
      return {
        pdf: blobUrl
      };
    }).catch(() => null).then(f => live && setFile(f));
    return () => {
      live = false;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [url, paged]);
  if (file === undefined) return null;
  const auto = Boolean(finds);
  const mark = file?.text == null ? null : auto ? lineWith(file.text, finds) : quote;
  const found = paged || Boolean(mark && findQuoteInText(file.text, mark));
  const at = page ? `근거는 ${page}쪽입니다.` : '';
  const hint = paged ? `근거 자리를 상자로 표시했습니다. ${at}` : file?.text == null ? auto ? `원문에서 위치를 찾지 못했습니다(PDF · 그림 원본은 값을 글자로 찾지 못합니다). ${at}` : at : !found ? `원문에서 위치를 찾지 못했습니다.${auto ? ' 원문에서 값을 직접 찾아 확인해 주세요.' : ''}` : auto ? '「자동으로 찾은 위치」 — 자동 판독이 알려 준 자리가 아니라 값을 글자로 찾아 그 줄을 굵게 · 밑줄로 표시했습니다. 값이 맞는지 확인해 주세요.' : '근거 문장을 굵게 · 밑줄로 표시했습니다.';
  return <DocViewer doc={{
    doc_id: name
  }} file={file} title={title} body={paged ? {
    q: {
      evidence: {
        page,
        boxes,
        quote
      }
    }
  } : found ? {
    q: {
      evidence: {
        quote: mark
      }
    }
  } : {}} field="q" page={page} pageUrl={pageUrl} hint={hint} jump missing="원본 파일을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요." onClose={onClose} />;
}
export default OriginalViewer;
