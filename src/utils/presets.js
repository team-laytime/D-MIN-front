// 12-02 후보 안 이름. B(상황형)는 서버가 A 결과의 탱크 · 예보 풍속으로 고른다(D-MIN-server planning.domain.choice, ADR 0009 T-16).
//   화면은 계산 전 후보 칸 이름에만 이 값을 쓰고, 계산이 끝나면 서버가 준 안(preset)으로 바꾼다.
export const BASE_PRESET = {
  id: 'base',
  label: '기본',
  desc: '기본 기준 그대로',
  params: {}
};
export const C_PRESET = {
  id: 'vessel_buffer',
  label: '도착 · 작업 지연 대비',
  desc: '배마다 늦어질 만큼 앞뒤 간격을 비워 둔 계획 (작업 여유 · 도착 여유, 데이터 팀 안 3)',
  params: {
    shifting: {
      vessel_buffer: true
    }
  }
};
