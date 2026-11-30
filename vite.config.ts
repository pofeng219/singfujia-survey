import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import {
  computeDailyVersionFromTimestamps,
  computeNextDailyVersion,
  formatSystemLastUpdated,
  formatVersionTag,
  getTaiwanDateParts,
  type DailyVersionState,
} from './utils/dailyVersion'

const VERSION_STATE_FILE = path.resolve(process.cwd(), 'build-version.json')

const readLocalVersionState = (): DailyVersionState | null => {
  try {
    if (!fs.existsSync(VERSION_STATE_FILE)) return null
    const parsed = JSON.parse(fs.readFileSync(VERSION_STATE_FILE, 'utf-8'))
    if (
      parsed &&
      typeof parsed.dateKey === 'string' &&
      typeof parsed.major === 'number' &&
      typeof parsed.minor === 'number' &&
      typeof parsed.lastUpdatedAt === 'number'
    ) {
      return parsed as DailyVersionState
    }
  } catch {
    // Ignore corrupt or unreadable local state file
  }
  return null
}

const getGitCommitTimestampsMs = (): number[] | null => {
  try {
    const out = execSync('git log --format=%ct -n 50', {
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf-8',
    })
    return out
      .split('\n')
      .map((line) => Number(line.trim()) * 1000)
      .filter((ts) => Number.isFinite(ts) && ts > 0)
  } catch {
    return null
  }
}

const getTaiwanBuildDateLabel = (command: 'build' | 'serve'): string => {
  const now = new Date()
  const nowMs = now.getTime()
  const { dateKey } = getTaiwanDateParts(now)

  // Prefer Git commit history (stateless & accurate on Vercel/GitHub deployments)
  const gitTimestamps = getGitCommitTimestampsMs()
  if (gitTimestamps !== null) {
    const { tag } = computeDailyVersionFromTimestamps(gitTimestamps, dateKey)
    return formatSystemLastUpdated(now, tag)
  }

  // Fallback for non-Git workspaces: track build timestamps locally in build-version.json
  const prevState = readLocalVersionState()
  if (command === 'build') {
    const nextState = computeNextDailyVersion(prevState, nowMs)
    try {
      fs.writeFileSync(VERSION_STATE_FILE, `${JSON.stringify(nextState, null, 2)}\n`, 'utf-8')
    } catch {
      // Ignore write failures in read-only environments
    }
    return formatSystemLastUpdated(now, formatVersionTag(nextState.major, nextState.minor))
  }

  const activeTag =
    prevState && prevState.dateKey === dateKey
      ? formatVersionTag(prevState.major, prevState.minor)
      : formatVersionTag(1, 0)
  return formatSystemLastUpdated(now, activeTag)
}

const getBuildId = (): string => {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
  const commit = env?.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) || 'build'
  return `${commit}-${Date.now()}`
}

const APP_BUILD_ID = getBuildId()

const emitVersionJsonPlugin = (buildId: string): Plugin => ({
  name: 'emit-version-json',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ buildId }),
    })
  },
  configureServer(server) {
    server.middlewares.use('/version.json', (_req, res) => {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'no-cache, no-store, max-age=0, must-revalidate')
      res.setHeader('Pragma', 'no-cache')
      res.setHeader('Expires', '0')
      res.end(JSON.stringify({ buildId }))
    })
  },
})

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react(), emitVersionJsonPlugin(APP_BUILD_ID)],
  define: {
    __SYSTEM_LAST_UPDATED__: JSON.stringify(getTaiwanBuildDateLabel(command)),
    __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: true,
  },
}))
