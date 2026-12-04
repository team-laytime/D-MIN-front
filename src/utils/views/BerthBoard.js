import { tankerSVG } from "../tanker.js";
const DARK_PALETTE = {
  '#3a8edb': '#0c1a25',
  '#2f80cc': '#0c1a25',
  '#7cc0f2': '#283e50',
  '#c4cad2': '#263240',
  '#8e96a1': '#3a4b5e',
  '#8b929c': '#536477',
  '#77808b': '#627385',
  '#5f6670': '#627385',
  '#b8392d': '#36495b',
  '#d6b24a': '#7f95a6',
  '#f4f5f7': '#a1b1bf',
  '#2e4a6e': '#263646',
  '#d6202f': '#536477',
  '#222': '#263646',
  '#e5ad00': '#7f95a6',
  '#dcecff': '#627385'
};
const darkTanker = (empty, hull) => tankerSVG({
  empty,
  hull
}).replace(/#[\da-f]{3,6}\b/gi, hex => DARK_PALETTE[hex] ?? hex);
const HULL = {
  dark: {
    bad: '#f2555d',
    on: '#ff7043',
    idle: '#627385'
  },
  light: {
    bad: '#c42b36',
    on: '#c2410c',
    idle: '#687788'
  }
};
const tanker = (dark, empty, tone) => dark ? darkTanker(empty, HULL.dark[tone]) : tankerSVG({
  empty,
  hull: HULL.light[tone]
});
export { DARK_PALETTE };
export { darkTanker };
export { HULL };
export { tanker };
