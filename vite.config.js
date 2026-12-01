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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __BUILD_INFO__: JSON.stringify(readBuildInfo()),
  },
})
