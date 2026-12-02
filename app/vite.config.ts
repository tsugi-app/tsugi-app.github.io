import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 사용자 사이트(tsugi-app.github.io)라 base는 '/'.
// 앱인토스 번들도 같은 설정으로 빌드한다 (VITE_CHANNEL=toss).
const web = process.env.VITE_CHANNEL !== 'toss';

export default defineConfig({
  plugins: [
    react(),
    {
      // 웹은 content.json을 JS와 나란히 받기 시작한다 (lib/content.ts의 loadContent가 같은 요청을 이어 쓴다).
      // 토스는 번들 내장본으로 그리므로 넣지 않는다.
      name: 'tsugi-preload-content',
      transformIndexHtml: () =>
        web ? [{ tag: 'link', attrs: { rel: 'preload', href: '/content.json', as: 'fetch', crossorigin: 'anonymous' }, injectTo: 'head' }] : [],
    },
  ],
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    // 라이브러리는 따로 묶는다. 앱 코드만 고친 배포에서는 이 파일들의 이름(해시)이 그대로라 다시 받지 않는다.
    // maplibre는 지도 탭에 들어갈 때만 받는다(MapScreen의 lazy import).
    rollupOptions: { output: { manualChunks: { react: ['react', 'react-dom'], maplibre: ['maplibre-gl'] } } },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
