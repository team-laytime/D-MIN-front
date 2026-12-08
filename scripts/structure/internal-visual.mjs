import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
const repo = resolve(import.meta.dirname, '../..');
const [
  baselineDist,
  candidateDist = join(repo, 'dist'),
  output = '/tmp/dmin-component-style-qa',
] = process.argv.slice(2);
if (!baselineDist)
  throw new Error(
    'Usage: node scripts/structure/visual.mjs BASELINE_DIST [CANDIDATE_DIST] [OUTPUT]',
  );
const { browser } = await import(
  pathToFileURL(join(repo, 'scripts/design-qa/browser.mjs'))
);
const { internalResponse } = await import(
  pathToFileURL(join(repo, 'scripts/structure/internal-fixture.mjs'))
);
const out = resolve(output);
const viewport = [
  Number(process.env.WIDTH || 1440),
  Number(process.env.HEIGHT || 1000),
];
const theme = process.env.THEME || 'light';
await mkdir(out, {
  recursive: true,
});
async function server(dist) {
  const s = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      const p = url.pathname.slice(4),
        cookie = req.headers.cookie ?? '',
        role = cookie.match(/perf-role=(\w+)/)?.[1] ?? 'SCHEDULER',
        anon = !cookie.includes('perf-mode=restored') && p === '/auth/me';
      try {
        if (p.endsWith('/live')) {
          res.writeHead(204);
          res.end();
          return;
        }
        if (p.endsWith('/events')) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
          });
          res.end(
            `event: run\ndata: ${JSON.stringify(internalResponse('/runs/1', 'GET', url, role))}\n\n`,
          );
          return;
        }
        const designState = cookie.match(/design-state=([\w-]+)/)?.[1];
        if (
          (designState === 'auth-loading' && p === '/auth/me') ||
          (designState === 'screen-loading' && p.endsWith('/payload'))
        )
          await new Promise((r) => setTimeout(r, 3000));
        if (designState === 'screen-error' && p.endsWith('/payload')) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ detail: '디자인 검증용 오류' }));
          return;
        }
        const data = anon
          ? {
              detail: '로그인 전',
            }
          : internalResponse(p, req.method, url, role);
        if (p === '/auth/me' || p === '/auth/login') data.role = role;
        res.writeHead(anon ? 401 : 200, {
          'Content-Type': 'application/json',
          'Set-Cookie': 'XSRF-TOKEN=synthetic-only; Path=/',
        });
        res.end(JSON.stringify(data));
      } catch (e) {
        res.writeHead(404);
        res.end(
          JSON.stringify({
            detail: e.message,
          }),
        );
      }
      return;
    }
    if (url.pathname === '/data/precedent-index.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ formatVersion: 2, cases: [] }));
      return;
    }
    try {
      const p = resolve(
        dist,
        url.pathname === '/'
          ? 'index.html'
          : '.' + decodeURIComponent(url.pathname),
      );
      if (!p.startsWith(dist + '/')) throw Error();
      const data = await readFile(p);
      res.setHeader(
        'Content-Type',
        {
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.html': 'text/html',
          '.json': 'application/json',
          '.woff2': 'font/woff2',
          '.woff': 'font/woff',
          '.png': 'image/png',
          '.pdf': 'application/pdf',
        }[extname(p)] ?? 'application/octet-stream',
      );
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return {
    s,
    origin: `http://127.0.0.1:${s.address().port}`,
  };
}
const scenarioFilter = new Set(
  (process.env.SCENARIOS || '').split(',').filter(Boolean),
);
const records = {},
  failures = [],
  coverage = {};
const props = [
  'display',
  'visibility',
  'position',
  'color',
  'backgroundColor',
  'backgroundImage',
  'fontSize',
  'fontFamily',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textDecorationLine',
  'textTransform',
  'whiteSpace',
  'wordBreak',
  'overflowWrap',
  'borderTopWidth',
  'borderTopColor',
  'borderTopStyle',
  'borderRightWidth',
  'borderRightColor',
  'borderBottomWidth',
  'borderBottomColor',
  'borderLeftWidth',
  'borderLeftColor',
  'borderRadius',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'gap',
  'rowGap',
  'columnGap',
  'overflow',
  'overflowX',
  'overflowY',
  'boxShadow',
  'opacity',
  'outlineWidth',
  'outlineStyle',
  'outlineColor',
  'outlineOffset',
  'cursor',
  'alignItems',
  'justifyContent',
  'flexDirection',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'gridTemplateColumns',
  'gridTemplateRows',
  'transform',
  'fill',
  'stroke',
  'strokeWidth',
  'strokeDasharray',
  'strokeLinecap',
  'strokeLinejoin',
  'textShadow',
  'objectFit',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'animationDuration',
  'animationTimingFunction',
  'transitionDuration',
];
const settle = (b) =>
  b.evaluate(
    'Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})))',
  );
for (const [label, dist] of [
  ['before', resolve(baselineDist)],
  ['after', resolve(candidateDist)],
]) {
  const { s, origin } = await server(dist);
  const shots = {};
  coverage[label] = new Set();
  async function capture(b, key, allowSkeleton = false) {
    await b.evaluate('document.fonts.ready');
    if (!allowSkeleton)
      await b.waitFor('!document.querySelector(".bp6-skeleton")');
    await settle(b);
    await b.evaluate(
      'document.querySelectorAll("*").forEach(e=>e.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations===Infinity).forEach(a=>{a.pause();a.currentTime=0}))',
    );
    await b.evaluate(
      'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))',
    );
    await b.screenshot(join(out, `${label}-${key}.png`));
    shots[key] = await b.evaluate(
      `(()=>{const props=${JSON.stringify(props)};const stable=e=>[...e.classList].filter(c=>!c.startsWith('_')&&!c.startsWith('css-')).join(' ');return [...document.querySelectorAll('#root *, .bp6-portal *')].filter(e=>!['STYLE','SCRIPT','defs','marker','stop','clipPath'].includes(e.tagName)&&e.getBoundingClientRect().width&&e.getBoundingClientRect().height).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);const pseudo=['::before','::after'].map(p=>{const x=getComputedStyle(e,p);return x.content==='none'||x.content==='normal'?null:[x.content,...props.map(k=>x[k])]});return {tag:e.tagName,cls:stable(e),text:[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').replace(/\\s+/g,' ').trim(),rect:[r.x,r.y,r.width,r.height].map(x=>Math.round(x*100)/100),style:props.map(p=>s[p]),pseudo}})})()`,
    );
    for (const row of shots[key])
      row.cls
        .split(' ')
        .filter(Boolean)
        .forEach((c) => coverage[label].add(c));
    console.log(label, key, shots[key].length);
  }
  const nav = (b, label) =>
    b.evaluate(
      `[...document.querySelectorAll('.rail-item')].find(e=>e.textContent.includes(${JSON.stringify(label)})).click()`,
    );
  const choose = (b, selector, index = 0) =>
    b.pointerClick(
      `document.querySelectorAll(${JSON.stringify(selector)})[${index}]`,
    );
  const closeDialog = async (b) => {
    await b.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await b.send('Input.dispatchKeyEvent', {
      type: 'keyUp',
      key: 'Escape',
      code: 'Escape',
      windowsVirtualKeyCode: 27,
    });
    await b.evaluate(
      'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))',
    );
    await settle(b);
    await b.evaluate(
      'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))',
    );
  };
  const hover = async (b, selector) => {
    const rect = await b.evaluate(
      `(()=>{const el=document.querySelector(${JSON.stringify(selector)});el.scrollIntoView({block:'center',inline:'nearest'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
    );
    await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...rect });
    await b.evaluate('new Promise(r=>setTimeout(r,180))');
  };
  async function scenario(role, name, run, mode = null) {
    if (scenarioFilter.size && !scenarioFilter.has(name)) return;
    const b = await browser();
    const pointerClick = async (expression) => {
      const point = await b.evaluate(
        `(()=>{const e=${expression};if(!e)throw Error('Missing click target');if(e.disabled)throw Error('Disabled click target');e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`,
      );
      await b.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        ...point,
      });
      await b.send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        button: 'left',
        clickCount: 1,
        ...point,
      });
      await b.send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        button: 'left',
        clickCount: 1,
        ...point,
      });
      await settle(b);
      await b.evaluate(
        'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))',
      );
    };
    b.pointerClick = pointerClick;
    b.click = async (label, scope = 'document') =>
      pointerClick(
        `([...(${scope}).querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)}||b.getAttribute('aria-label')===${JSON.stringify(label)}||[...b.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join('').trim()===${JSON.stringify(label)}))`,
      );
    try {
      if (mode)
        await b.send('Network.setCookie', {
          name: 'design-state',
          value: mode,
          url: origin,
        });
      await b.viewport(...viewport);
      await b.send('Network.enable');
      await b.send('Network.setBlockedURLs', {
        urls: ['https://tile.openstreetmap.org/*'],
      });
      if (role)
        for (const [name, value] of [
          ['perf-mode', 'restored'],
          ['perf-role', role],
        ])
          await b.send('Network.setCookie', { name, value, url: origin });
      await b.navigate(`${origin}/?theme=${theme}`);
      await run(b);
      const errors = b.errors.filter((e) => typeof e === 'string');
      if (errors.length) throw Error(errors.join('\n'));
    } catch (e) {
      failures.push({ label, name, error: e.message });
      console.log('FAILED', label, name, e.message);
      await b
        .screenshot(join(out, `${label}-FAILED-${name}.png`))
        .catch(() => {});
    } finally {
      await b.close();
    }
  }
  try {
    await scenario(
      'SCHEDULER',
      'session-loading',
      async (b) => {
        await b.waitFor('!!document.querySelector(".session-loading")');
        await capture(b, 'session-loading', true);
      },
      'auth-loading',
    );
    await scenario(
      'SCHEDULER',
      'screen-loading',
      async (b) => {
        await b.waitFor(
          '!!document.querySelector(".home-console .bp6-skeleton")',
        );
        await capture(b, 'home-skeleton', true);
      },
      'screen-loading',
    );
    await scenario(
      'SCHEDULER',
      'screen-error',
      async (b) => {
        await b.waitFor(
          '!!document.querySelector(".screen-body .bp6-callout.bp6-intent-danger")',
        );
        await capture(b, 'home-error');
      },
      'screen-error',
    );
    await scenario(null, 'auth', async (b) => {
      await b.waitFor('!!document.querySelector("#login-id")');
      await capture(b, 'auth-login');
      await hover(b, '.login-signup-btn');
      await capture(b, 'auth-button-hover');
      await b.click('회원가입');
      await b.waitFor('!!document.querySelector(".login-role")');
      await capture(b, 'auth-signup');
      await choose(b, '.login-role button', 1);
      await capture(b, 'auth-signup-role');
      await b.evaluate(
        'document.querySelector(".login-signup-form input").focus()',
      );
      await capture(b, 'auth-input-focus');
    });
    await scenario('SCHEDULER', 'home', async (b) => {
      await b.waitFor('!!document.querySelector(".home-map-vessel")');
      await capture(b, 'home-details');
      await b.evaluate(
        `(()=>{const e=document.querySelector('.home-map-vessel-wrap');e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))})()`,
      );
      await b.waitFor('!!document.querySelector(".home-map-tip")');
      await capture(b, 'home-marker-tooltip');
      await b.evaluate(
        `document.querySelector('.home-map-vessel-wrap').dispatchEvent(new MouseEvent('mouseout',{bubbles:true}))`,
      );
      await b.click('기준 시각 고르기');
      await capture(b, 'home-date-picker');
      await b.click('기준 시각 고르기');
      await choose(b, '.who');
      await capture(b, 'home-user-menu');
      await closeDialog(b);
      await b.evaluate('document.body.click()');
      await b.evaluate("document.querySelector('.home-map-vessel').click()");
      await b.waitFor('!!document.querySelector(".vessel-drawer-root")');
      await capture(b, 'vessel-card');
      await choose(b, '.vc-more summary');
      await capture(b, 'vessel-card-expanded');
      for (const [key, label] of [
        ['contract', '계약'],
        ['evidence', '계획 일정'],
        ['notes', '메모 0'],
        ['history', '변경 이력 0'],
      ]) {
        await b.click(label, 'document.querySelector(".vessel-drawer-tabs")');
        await capture(b, 'vessel-' + key);
      }
      await b.click('닫기', 'document.querySelector(".vessel-drawer")');
      await b.click('사용법');
      await b.waitFor('!!document.querySelector(".tour-card")');
      await capture(b, 'tour-first');
      await closeDialog(b);
    });
    await scenario('SCHEDULER', 'planning', async (b) => {
      await b.waitFor('!!document.querySelector(".home-map-vessel")');
      await nav(b, '계획 조건');
      await b.waitFor('!!document.querySelector(".vt-table")');
      await capture(b, 'planning-vessel-detail');
      await choose(b, '.vt-pick input', 0);
      await choose(b, '.vt-pick input', 1);
      await choose(b, '.vt-cmp-btn');
      await capture(b, 'planning-vessel-compare');
      await b.input('.vt-search input', '없는선박');
      await capture(b, 'planning-empty-search');
      await b.input('.vt-search input', '');
      await b.input('.vt-eta input', '2025-11-09T06:30');
      await capture(b, 'planning-changed-eta');
      await choose(b, '.pi-tabs button', 1);
      await capture(b, 'planning-berth');
      await b.click('구간 추가');
      await capture(b, 'planning-block-added');
      await choose(b, '.pi-tabs button', 2);
      await capture(b, 'planning-weather');
      await hover(b, '.wx-chart svg');
      await capture(b, 'planning-weather-hover');
    });
    await scenario('SCHEDULER', 'comparison', async (b) => {
      await b.waitFor('!!document.querySelector(".home-map-vessel")');
      await nav(b, '후보 비교·확정');
      await b.waitFor('!!document.querySelector(".cmp-risk-more")');
      await capture(b, 'comparison-risk-content');
      await choose(b, '.cmp-risk-more');
      await b.waitFor('!!document.querySelector(".cmp-risk-dialog")');
      await capture(b, 'risk-dialog-all');
      for (const [i, key] of [
        [1, 'high'],
        [2, 'medium'],
        [3, 'low'],
      ]) {
        await choose(b, '.cmp-rd-tabs button', i);
        await capture(b, 'risk-dialog-' + key);
      }
      await closeDialog(b);
      await choose(b, '.cmp-risk-more');
      await choose(b, '.cmp-rd-list li');
      await capture(b, 'risk-gantt-context');
      for (const [i, key] of [
        [1, 'tank'],
        [2, 'work-gap'],
        [3, 'laytime'],
      ]) {
        await choose(b, '.cmp-risk-more');
        await choose(b, '.cmp-rd-list li', i);
        await capture(b, 'risk-' + key + '-chart');
      }
      await hover(b, '.pg-bar');
      await capture(b, 'gantt-bar-hover');
      await choose(b, '.pg-bar');
      await capture(b, 'gantt-bar-selected');
      await choose(b, '.sc-now > details > summary');
      await capture(b, 'current-candidates-expanded');
      await choose(b, '.sc-table details summary');
      await capture(b, 'current-candidate-risk-evidence');
      const option = await b.evaluate(
        'document.querySelector(".sc-now select").options[1]?.value',
      );
      if (option) {
        await b.input('.sc-now select', option);
        await capture(b, 'precedent-constraint');
      }
    });
    await scenario('SCHEDULER', 'mail', async (b) => {
      await b.waitFor('!!document.querySelector(".home-map-vessel")');
      await nav(b, '확정 통보 메일');
      await b.waitFor('!!document.querySelector(".ml-page")');
      await capture(b, 'mail-preview');
      await choose(b, '.ml-files button');
      await b.waitFor('!!document.querySelector(".ml-xlsx-tabs")');
      await capture(b, 'mail-attachment');
      const sheetCount = await b.evaluate(
        'document.querySelectorAll(".ml-xlsx-tabs button").length',
      );
      for (let i = 1; i < sheetCount; i++) {
        await choose(b, '.ml-xlsx-tabs button', i);
        await capture(b, 'mail-attachment-sheet-' + i);
      }
      await closeDialog(b);
      for (const [index, name] of [
        [1, 'port'],
        [2, 'production'],
        [3, 'payer'],
      ]) {
        await b.evaluate(
          `document.querySelectorAll('.ml-dd-head')[${index}].click()`,
        );
        await b.waitFor(
          `!!document.querySelector('.ml-dd:nth-child(${index + 1}) .ml-dd-list button')`,
        );
        await b.evaluate(
          `document.querySelector('.ml-dd:nth-child(${index + 1}) .ml-dd-list button').click()`,
        );
        await b.evaluate(
          'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))',
        );
        await capture(b, 'mail-' + name);
        if (name === 'payer') {
          await choose(b, '.ml-files button');
          await b.waitFor('!!document.querySelector(".rpt-doc")');
          await capture(b, 'mail-report-attachment');
          await closeDialog(b);
        }
      }
      const buttons = await b.evaluate(
        '[...document.querySelectorAll(".ml-page button")].map(e=>({text:e.textContent.trim(),aria:e.getAttribute("aria-label")}))',
      );
      await writeFile(
        join(out, `${label}-mail-buttons.json`),
        JSON.stringify(buttons),
      );
      await nav(b, '메일함');
      await b.waitFor('!!document.querySelector(".inbox-page")');
      await capture(b, 'inbox');
      await b.click('메일 쓰기');
      await capture(b, 'compose-dialog');
      await b.input('.mb-compose input', '검증용 제목');
      await b.click('보내기', 'document.querySelector(".mb-compose")');
      await capture(b, 'compose-confirm');
      await closeDialog(b);
      await closeDialog(b);
    });
    await scenario('CONTRACT', 'contracts', async (b) => {
      await b.waitFor('!!document.querySelector(".ct-docs tbody tr")');
      await capture(b, 'contract-documents');
      await nav(b, '추출값 검토');
      await b.waitFor('!!document.querySelector(".ct-terms tbody tr.click")');
      await capture(b, 'contract-terms');
      await choose(b, '.ct-terms tbody tr.click');
      await capture(b, 'contract-field-detail');
      await choose(b, '.ct-docbar button');
      await b.waitFor('!!document.querySelector(".ct-viewer")');
      await capture(b, 'contract-original-viewer');
      await b.click('검토 필수', 'document.querySelector(".ct-viewer-bar")');
      await capture(b, 'contract-original-marks');
      await b.click('전체', 'document.querySelector(".ct-viewer-bar")');
      await b.waitFor('!!document.querySelector(".ct-viewer button.ct-box")');
      await b.click('확대', 'document.querySelector(".ct-viewer")');
      await capture(b, 'contract-original-zoom');
      await b.evaluate(
        "document.querySelector('.ct-viewer button.ct-box').click()",
      );
      await b.waitFor('!!document.querySelector(".ct-pop")');
      await capture(b, 'contract-original-evidence-popup');
      await closeDialog(b);
      await choose(b, '.ct-vessel', 1);
      await capture(b, 'contract-other-vessel');
      const buttons = await b.evaluate(
        '[...document.querySelectorAll(".ct-page button")].map(e=>({text:e.textContent.trim(),aria:e.getAttribute("aria-label")}))',
      );
      await writeFile(
        join(out, `${label}-contract-buttons.json`),
        JSON.stringify(buttons),
      );
    });
    await scenario('PAYER', 'claims', async (b) => {
      await b.waitFor('!!document.querySelector(".dm-board tbody tr")');
      await capture(b, 'claim-charts');
      await hover(b, '.dm-chart svg');
      await capture(b, 'claim-chart-hover');
      await b.click('표로 보기');
      await capture(b, 'claim-dashboard-table');
      await nav(b, '청구 목록');
      await b.waitFor('!!document.querySelector(".dm-claims tbody tr.click")');
      await capture(b, 'claim-list');
      await b.click('청구 등록');
      await capture(b, 'claim-registration');
      await b.click('등록 닫기');
      await choose(b, '.dm-claims tbody tr.click');
      await b.waitFor('!!document.querySelector(".dm-views")');
      await capture(b, 'claim-items');
      for (const [i, key] of [
        [1, 'lines'],
        [2, 'edits'],
        [3, 'scenario'],
        [4, 'opinion'],
      ]) {
        await choose(b, '.dm-views button', i);
        await capture(b, 'claim-' + key);
        if (key === 'lines') {
          await b.click('행 추가');
          await capture(b, 'claim-add-line-dialog');
          await closeDialog(b);
          await choose(b, '.dm-page button[aria-label$="행 수정"]');
          await capture(b, 'claim-edit-line-dialog');
          await closeDialog(b);
          await choose(b, '.dm-page button[aria-label$="행 삭제"]');
          await capture(b, 'claim-delete-line-confirm');
          await closeDialog(b);
        }
      }
      await b.click('보류');
      await capture(b, 'claim-hold-form');
      await nav(b, '청구 목록');
      await b.waitFor('!!document.querySelector(".dm-archived")');
      await choose(b, '.dm-archived');
      await b.waitFor(
        '!!document.querySelector(".dm-page .dm-callout") && document.body.textContent.includes("지난 청구는 요약만")',
      );
      await capture(b, 'claim-archived');
      const buttons = await b.evaluate(
        '[...document.querySelectorAll(".dm-page button")].map(e=>({text:e.textContent.trim(),aria:e.getAttribute("aria-label")}))',
      );
      await writeFile(
        join(out, `${label}-claim-buttons.json`),
        JSON.stringify(buttons),
      );
    });
    await scenario('VIEWER', 'schedule', async (b) => {
      await b.waitFor('!!document.querySelector(".schedule-table tbody tr")');
      await capture(b, 'schedule-list');
      await b.click('부두별');
      await capture(b, 'schedule-berth');
      await b.click('차트');
      await capture(b, 'schedule-chart');
      await b.click('내 부두');
      await capture(b, 'schedule-my-pier');
    });
    await scenario('ADMIN', 'admin', async (b) => {
      await b.waitFor('document.querySelectorAll(".am-row-select").length>0');
      await capture(b, 'admin-request-details');
      await b.click('반려하기', 'document.querySelector(".am-detail")');
      await capture(b, 'admin-reject-dialog');
      await b.input('#am-reject-category', '직접 입력');
      await capture(b, 'admin-reject-custom');
      await closeDialog(b);
      await b.click('승인하기', 'document.querySelector(".am-detail")');
      await capture(b, 'admin-approve-dialog');
      await closeDialog(b);
      await b.click('전체 계정');
      await capture(b, 'admin-accounts');
      await b.click('변경', 'document.querySelector(".am-detail")');
      await capture(b, 'admin-role-dialog');
      await b.input('.dmin-admin-dialog select', 'user');
      await capture(b, 'admin-role-viewer-dialog');
      await closeDialog(b);
      await b.click('계정 비활성화');
      await capture(b, 'admin-deactivate-dialog');
      await closeDialog(b);
      await b.click('처리 이력');
      await capture(b, 'admin-history');
      await b.click('가입 신청');
      await b.click('반려');
      await capture(b, 'admin-rejected');
      await b.viewport(960, 800);
      await b.click('승인 대기');
      await choose(b, '.am-mobile-row');
      await b.waitFor('!!document.querySelector(".am-inspector-dialog")');
      await capture(b, 'admin-compact-inspector');
      await b.viewport(640, 800);
      await capture(b, 'admin-narrow-inspector');
    });
    records[label] = shots;
  } finally {
    s.closeAllConnections();
    await new Promise((r) => s.close(r));
  }
}
const diff = [];
for (const key of new Set([
  ...Object.keys(records.before),
  ...Object.keys(records.after),
])) {
  const a = records.before[key] || [],
    b = records.after[key] || [],
    changes = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i]))
      changes.push({ index: i, before: a[i], after: b[i] });
  diff.push({
    screen: key,
    before: a.length,
    after: b.length,
    differences: changes.length,
    changes: changes.slice(0, 12),
  });
}
await writeFile(join(out, 'snapshots.json'), JSON.stringify(records));
await writeFile(
  join(out, 'comparison.json'),
  JSON.stringify(
    {
      viewport,
      theme,
      props,
      failures,
      coverage: Object.fromEntries(
        Object.entries(coverage).map(([k, v]) => [k, [...v].sort()]),
      ),
      states: diff,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify({ states: diff.map(({ changes, ...r }) => r), failures }),
);
if (failures.length || diff.some((d) => d.differences)) process.exitCode = 1;
