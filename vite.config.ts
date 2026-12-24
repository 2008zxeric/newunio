import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

// 密钥迁移护栏：旧变量名若还残留 legacy anon JWT，构建前剔除，
// 避免 Vite 把它原样内联进浏览器产物（运行时本已忽略，见
// src/lib/supabasePublicConfig.ts）。新 publishable 值不受影响。
if (
  process.env.VITE_SUPABASE_ANON_KEY &&
  !process.env.VITE_SUPABASE_ANON_KEY.startsWith('sb_publishable_')
) {
  delete process.env.VITE_SUPABASE_ANON_KEY;
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      // 按需 chunk（画册/海报/详情文案）不进首屏 modulepreload，
      // 否则 Vite 会把入口的动态依赖也预载，抵消按需加载
      modulePreload: {
        resolveDependencies: (_filename, deps) =>
          deps.filter((d) => !/chunk-brandbook|chunk-poster|data-copy-/.test(d)),
      },
      // 分包优化：大依赖与大模块独立 chunk，浏览器并行加载（首屏更快）
      // 注意：前台主链路禁用 React.lazy（曾两次导致白屏），此处只做静态分包，
      // 各 chunk 仍由入口静态引用、随首屏并行加载，不改变加载语义，只改善并行与缓存粒度。
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('node_modules/react-router-dom') || id.includes('node_modules/react-dom') || id.includes('node_modules/react/'))
                return 'vendor-react';
              if (id.includes('node_modules/motion/')) return 'vendor-motion';
              if (id.includes('node_modules/d3')) return 'vendor-d3';
              if (id.includes('node_modules/lucide-react')) return 'vendor-lucide';
              if (id.includes('node_modules/@supabase/supabase-js')) return 'vendor-supabase';
              return undefined;
            }
            // 详情全译文独立分包：经 productCopy 动态 import，首屏不预载
            if (id.includes('/src/data/productEnFull')) return 'data-copy-en';
            if (id.includes('/src/data/productZhFull')) return 'data-copy-zh';
            if (id.includes('/src/data/')) return 'data-catalog';
            if (id.includes('/src/lib/pinyinMap')) return 'data-pinyin';
            if (id.includes('/src/components/BrandBookViewer')) return 'chunk-brandbook';
            if (id.includes('/src/components/PosterExporter')) return 'chunk-poster';
            if (id.includes('/src/components/SolarTermsBanner')) return 'chunk-solarterms';
            return undefined;
          },
        },
      },
    },
  };
});
