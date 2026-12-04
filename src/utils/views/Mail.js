import { TEMPLATES, TAGS } from "../mailGroups.js";
const defaultDraft = g => ({
  tpl: g.tpl,
  subject: TEMPLATES[g.tpl].subject,
  body: TEMPLATES[g.tpl].body
});
const TAG_HINT = Object.fromEntries(TAGS);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const chip = t => `<span class="tg" contenteditable="false" data-tag="${esc(t)}" title="${esc(TAG_HINT[t] ?? '')}">${esc(t)}</span>`;
const toHtml = text => text.split(/(\{\{.+?\}\})/g).map(part => {
  const m = part.match(/^\{\{(.+?)\}\}$/);
  return m ? chip(m[1]) : esc(part).replace(/\n/g, '<br>');
}).join('');
function toText(node) {
  let s = '';
  node.childNodes.forEach(n => {
    if (n.nodeType === 3) s += n.nodeValue.replace(/​/g, '');else if (n.nodeName === 'BR') s += '\n';else if (n.dataset?.tag) s += `{{${n.dataset.tag}}}`;else if (n.nodeName === 'DIV' || n.nodeName === 'P') s += (s && !s.endsWith('\n') ? '\n' : '') + toText(n);else s += toText(n);
  });
  return s;
}

/** 태그 칩 편집기. resetKey가 바뀔 때만 value로 다시 그린다(입력 중 커서가 튀지 않게). */
export { defaultDraft };
export { TAG_HINT };
export { esc };
export { chip };
export { toHtml };
export { toText };
