import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 어느 경로 아래에서 서비스돼도 되도록 상대 경로로 빌드한다.
// 12-02 화면은 서버(D-MIN-server) 하나만 부른다. 엔진 · 전처리 · 리스크(/engine · /prep · /risk)는 서버가 부르므로 프록시를 지웠다(이슈 #14).
export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    proxy: {
      ...(process.env.VITE_RISK_SUMMARY_PREVIEW === '1' ? {
        '/api/local-risk-summaries': {
          target: 'http://127.0.0.1:8004',
          rewrite: () => '/summaries',
        },
      } : {}),
      // /api → Spring 서버(로컬 통합 환경 D-MIN-infra/local 기본 127.0.0.1:8080, 다른 주소는 SERVER_URL).
      //   경로를 바꾸지 않고 넘긴다(배포의 ALB와 같음). 같은 주소라 세션 쿠키 · XSRF-TOKEN이 그대로 동작한다.
      //   실행 진행(SSE, /api/runs/{id}/events)도 이 프록시를 지난다.
      '/api': { target: process.env.SERVER_URL ?? 'http://127.0.0.1:8080' },
    },
  },
})
