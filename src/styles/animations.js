import { keyframes } from '@emotion/react';

export const CmpFlashAnimation = keyframes`
0% { box-shadow: inset 0 0 0 999px color-mix(in srgb, var(--amber) 35%, transparent); }
100% { box-shadow: inset 0 0 0 999px transparent; }
`;

export const LiveFlashDownAnimation = keyframes`
0% { background: rgba(46, 160, 67, 0.38); }
100% { background: transparent; }
`;

export const LiveFlashUpAnimation = keyframes`
0% { background: rgba(218, 54, 51, 0.38); }
100% { background: transparent; }
`;

export const LiveTextDownAnimation = keyframes`
0%, 45% { color: var(--green, #2ea043); }
100% { color: inherit; }
`;

export const LiveTextUpAnimation = keyframes`
0%, 45% { color: var(--red, #da3633); }
100% { color: inherit; }
`;

export const LiveDeltaFadeAnimation = keyframes`
0%, 60% { opacity: 1; }
100% { opacity: 0; }
`;

export const LiveSpinAnimation = keyframes`
to { transform: rotate(360deg); }
`;

export const PgPopAnimation = keyframes`
from { opacity: 0; transform: translateY(8px) scale(.97); }
to { opacity: 1; transform: none; }
`;

// AI가 쓰는 중: 얇은 막대가 왼쪽에서 오른쪽으로 지나간다
export const AiBarAnimation = keyframes`
0% { transform: translateX(-100%); }
100% { transform: translateX(250%); }
`;

// AI 글이 방금 도착한 패널: 테두리 안쪽이 잠깐 밝아졌다 사라진다
export const AiFreshAnimation = keyframes`
0% { box-shadow: inset 0 0 0 2px var(--accent), 0 0 0 4px var(--accent-wash); }
100% { box-shadow: inset 0 0 0 2px transparent, 0 0 0 4px transparent; }
`;
