import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// معلومات النسخة اللي اتبنت (بتظهر في صفحة حالة النظام)
function readBuildInfo() {
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))
  let commit
  try {
    const [hash, message, date] = execFileSync('git', ['log', '-1', '--format=%H%n%s%n%cI'], { encoding: 'utf8' })
      .trim()
      .split('\n')
    commit = { hash, shortHash: hash.slice(0, 7), message, date }
  } catch {
    commit = null
  }
  return { version, commit, builtAt: new Date().toISOString() }
}

// إصدار الواجهة المتوافق مع الـAPI (يقارن بـminClient في /api/health)
const CLIENT_VERSION = 6
const buildInfo = readBuildInfo()

// يولّد public Service Worker عند البناء: الإصدار + الملفات الأساسية للتخزين المسبق (بدون مكتبات إضافية)
function serviceWorker() {
  return {
    name: 'waed-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.values(bundle)
        // كل chunks مطلوبة لتعمل المسارات الكسولة عند إعادة فتح الـPWA بلا شبكة.
        // التثبيت يحدث بعد load، فلا يؤخر أول رسم للواجهة.
        .filter((item) => item.type === 'chunk' || (item.type === 'asset' && /\.css$/.test(item.fileName)))
        .map((item) => `/${item.fileName}`)
      const precache = ['/index.html', '/offline.html', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/maskable-192.png', ...files]
      const version = `${CLIENT_VERSION}-${buildInfo.commit?.shortHash || 'dev'}-${Date.parse(buildInfo.builtAt).toString(36)}`
      const source = readFileSync(new URL('./pwa/sw.template.js', import.meta.url), 'utf8')
        .replace('/* global __PRECACHE__ */\n', '')
        .replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`)
        .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(precache)};`)
      if (source.includes('__PRECACHE__') || source.includes('__VERSION__')) throw new Error('service worker template not fully generated')
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), serviceWorker()],
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo),
    __CLIENT_VERSION__: JSON.stringify(CLIENT_VERSION),
  },
})
