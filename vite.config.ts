import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 새 버전 배포 시 다음 실행 때 자동으로 갱신
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg', 'harin.webmanifest', 'icons/harin-v2-icon.svg', 'icons/harin-v2-192.png', 'icons/harin-v2-512.png', 'icons/harin-v2-maskable-512.png', 'icons/harin-v2-apple-touch-180.png'],
      manifest: {
        name: '망포꿈수학 학사운영',
        short_name: '학사운영',
        description: '요일별 회차 계획과 수업 안내 달력 만들기',
        lang: 'ko',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#1F3A8A',
        // 홈 화면 아이콘을 길게 누르면 나오는 바로가기
        shortcuts: [{ name: '하린 시간표', short_name: '하린', url: '/#/harin', icons: [{ src: 'icons/harin-v2-192.png', sizes: '192x192', type: 'image/png' }] }],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 앱 파일(JS·CSS·폰트·아이콘)만 저장. Supabase 데이터 요청은 저장하지 않고 항상 서버에서 받음
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
        // /harin도 오프라인·새로고침 때 저장된 index.html로 열린다(index.html <head> 스크립트가 주소를 보고 하린 manifest·아이콘으로 바꾼다)
        navigateFallbackDenylist: [/^\/api/],
      },
    }),
    // harin.html에는 하린이 시간표 앱 정보만 남긴다(PWA 도구가 공부방 앱 정보를 모든 html에 넣기 때문)
    {
      name: 'harin-manifest-only',
      apply: 'build',
      enforce: 'post',
      closeBundle() {
        const strip = /<link rel="manifest" href="\/manifest\.webmanifest"[^>]*>/;
        // harin.html: 하린 정보만. index.html: manifest 링크는 <head> 스크립트가 주소에 맞게 넣으므로 도구가 넣은 것은 뺀다
        for (const name of ['dist/harin.html', 'dist/index.html']) {
          const file = resolve(import.meta.dirname, name);
          if (!existsSync(file)) continue;
          writeFileSync(file, readFileSync(file, 'utf8').replace(strip, ''));
        }
      },
    },
  ],
  build: {
    rollupOptions: {
      // 하린이 시간표 주소 /harin(SPEC_harin 2장)
      input: { main: 'index.html', harin: 'harin.html' },
    },
  },
  test: {
    environment: 'node',
  },
});
