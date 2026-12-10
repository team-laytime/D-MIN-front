// 테마: 라이트가 기본이고, 주소에 ?theme=dark 를 붙이면 다크.
const theme = new URLSearchParams(location.search).get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.theme = theme;
document.documentElement.style.colorScheme = theme;
document.body.classList.toggle('bp6-dark', theme === 'dark');
/** Blueprint 포털(드로어·팝오버)에 붙일 테마 클래스. */
export const useDarkClass = () => theme === 'dark' ? 'bp6-dark' : '';

// 11-24 글씨 크기: 선박 스케줄러는 40~50대 숙련자가 많아 큰 글씨가 필요할 수 있다.
// 화면 글씨가 px로 고정돼 있어 화면 전체를 비율(zoom)로 키운다. 주소의 ?font=large · xlarge, 없으면 보통.
const FONT_SCALES = [{
  id: 'normal',
  zoom: 1
}, {
  id: 'large',
  zoom: 1.15
}, {
  id: 'xlarge',
  zoom: 1.3
}];
const font = FONT_SCALES.find(f => f.id === new URLSearchParams(location.search).get('font')) ?? FONT_SCALES[0];
function applyFont() {
  document.documentElement.style.zoom = String(font.zoom);
}
applyFont();
/** 11-25 로그인 화면은 글씨 크기 배율(zoom)을 받지 않는다. 화면 전체가 커지면 카드가 아래로 밀리고 푸터가 잘린다.
 *  로그인 화면이 떠 있는 동안 1로 두고, 사라지면 고른 배율로 되돌린다. */
export function suspendFontZoom() {
  document.documentElement.style.zoom = '1';
  return applyFont;
}
