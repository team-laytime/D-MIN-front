// 12-02 서버 기준정보 파일(D-MIN-server `dmin.reference-data.file`)을 지금 화면이 쓰는 값으로 한 번 만든다.
//   node tools/real-data/build_reference_data.mjs [출력 경로]   (기본 ../D-MIN-infra/local/data/reference-data.json)
//
// 일회용이다. 화면이 서버(BERTH-01)를 읽게 되면 부두 이름 · 좌표 · 하역팀 규칙(src/utils)은 지우고,
// 만든 JSON이 기준이 된다(dataset 팀이 묶음과 함께 관리). 결과 파일은 repo에 올리지 않는다(실제 부두 제원 · 선박명표).
//
// 재료: public/data/real-2025.json의 엔진 요청 master(부두 제원 · 제품군 · 선종), public/data/vessel-ref.json(선박명표),
//       src/utils/dataset.js(부두 묶음 · 화면 이름 · 별칭 · 화물 이름), seaRoutes.js(좌표 · 계류점), teams.js(가상 하역팀).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { berthCode, berthLabel, cargoName, pierName, pierOf } from '../../src/utils/dataset.js'
import { BERTH_GEO } from '../../src/utils/seaRoutes.js'
import { PIER_TEAMS } from '../../src/utils/teams.js'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const out = resolve(process.argv[2] ?? resolve(root, '../D-MIN-infra/local/data/reference-data.json'))
const master = JSON.parse(readFileSync(resolve(root, 'public/data/real-2025.json'), 'utf8')).request.master
const vesselRef = JSON.parse(readFileSync(resolve(root, 'public/data/vessel-ref.json'), 'utf8'))

// dataset.js tankGroupOf의 CLASS_LABEL과 같은 이름(그쪽은 내보내지 않음)
const CLASS_NAME = { CR: '원유', PP: '석유제품', PC: '화학', LB: '윤활유', SP: '특수' }
const SIZE = { 소형: 'SMALL', 대형: 'LARGE', 초대형: 'VERY_LARGE' }
const num = (x) => (x == null ? null : x)
const int = (x) => (x == null ? null : Math.round(x))

const groupClass = new Map()
for (const p of master.products) {
  const prev = groupClass.get(p.group)
  if (prev && prev !== p.product_class) throw new Error(`제품군 ${p.group}이 분류 둘(${prev}, ${p.product_class})에 걸림`)
  groupClass.set(p.group, p.product_class)
}

const productClasses = Object.entries(master.vessel_types).map(([code, vesselType]) => ({ code, name: CLASS_NAME[code] ?? code, vesselType }))
const productGroups = [...groupClass].sort(([a], [b]) => a.localeCompare(b)).map(([code, productClass]) => ({ code, productClass, name: cargoName(code) }))

const berths = master.berths.map((b) => {
  const id = b.berth
  const geo = BERTH_GEO[id]
  if (!geo) throw new Error(`좌표 없음: ${id}`)
  const size = SIZE[b.size]
  if (!size) throw new Error(`모르는 크기 ${b.size}: ${id}`)
  const aliases = [...new Set([`#${id}`, berthCode(id)].filter((a) => a !== id))]
  const pier = pierOf(id)
  return {
    code: id,
    aliases,
    sizeClass: size,
    limits: {
      maxDwtTons: int(b.max_dwt), maxDraftMeters: num(b.max_draft), maxLoaMeters: num(b.max_loa),
      minLoaMeters: num(b.min_loa), minPblMeters: num(b.min_pbl), minDwtTons: int(b.min_dwt),
    },
    productGroups: [...new Set(master.products.filter((p) => p.berth === id).map((p) => p.group))],
    pier,
    label: berthLabel(id),
    position: { lat: geo.pos[0], lon: geo.pos[1] },
    moor: { lat: geo.moor[0], lon: geo.moor[1] },
    // 가스부두는 공개 좌표가 없어 근사 위치다(dataset.js approxPos와 같음)
    approxPosition: pier === 'GAS',
  }
})

const usedPiers = new Set(berths.map((b) => b.pier))
const piers = Object.values(PIER_TEAMS).filter((t) => usedPiers.has(t.pier)).map((t) => ({
  code: t.pier,
  name: pierName(t.pier),
  // 하역팀 사람 · 연락처는 화면 동작용 가상 값이다(teams.js)
  sourceType: 'SYNTHETIC',
  team: { name: t.team, lead: t.lead, phone: t.tel, email: t.mail },
}))

const clean = (x) => (x == null || x === 'None' || x === '' ? null : x)
const vessels = Object.entries(vesselRef).map(([callSign, r]) => ({
  callSign,
  nameKo: clean(r.nameKo),
  nameEn: clean(r.nameEn),
  flag: clean(r.flag),
  web: clean(r.web?.source),
  usualBerths: (clean(r.usualBerths) ?? '').split(',').map((s) => s.trim()).filter(Boolean),
}))

const file = {
  // 부두 제원은 데이터 팀 샘플(Sample data.xlsx), 좌표는 공개 자료 근사라 가정값으로 둔다
  sourceType: 'ASSUMED',
  productClasses, productGroups, piers, berths, vessels,
}
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, JSON.stringify(file, null, 2) + '\n')
console.log(`기준정보 → ${out}\n  분류 ${productClasses.length} · 제품군 ${productGroups.length} · 부두 묶음 ${piers.length} · 선석 ${berths.length} · 선박명표 ${vessels.length}`)
