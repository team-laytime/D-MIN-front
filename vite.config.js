import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { optimizationAgent } from './scripts/optimization-agent.js'

// GitHub Pages는 /<repo>/ 아래에서 서비스되므로 상대 경로로 빌드한다.
// /engine → 팀 최적화 엔진 API(berth_sim.api, 기본 127.0.0.1:8000). 엔진은 CORS를 열지 않아 개발 서버가 대신 부른다.
// .env.local의 키·토큰과 서버 주소는 에이전트 서버(process.env)만 읽는다. 셸에 이미 있는 값이 우선한다.
// VITE_로 시작하지 않는 값은 브라우저 번들에 들어가지 않는다.
export default defineConfig(({ mode }) => {
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ''))) if (value !== '') process.env[key] ??= value
  return {
    base: './',
    plugins: [react(), optimizationAgent()],
    server: {
      proxy: {
        '/engine': { target: process.env.ENGINE_URL ?? 'http://127.0.0.1:8000', changeOrigin: true, rewrite: (p) => p.replace(/^\/engine/, '') },
        // 11-25 /risk → 팀 리스크 모델 API(berth_risk, 엔진 저장소에서 `RISK_API_HOST=127.0.0.1 .venv/bin/python -m berth_risk serve`, 기본 8002)
        '/risk': { target: process.env.RISK_URL ?? 'http://127.0.0.1:8002', changeOrigin: true, rewrite: (p) => p.replace(/^\/risk/, '') },
      },
    },
  }
})
