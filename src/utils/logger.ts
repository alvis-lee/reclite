import {
  info as tauriInfo,
  error as tauriError,
  warn as tauriWarn,
  debug as tauriDebug,
} from '@tauri-apps/plugin-log'

// 保存原始 console 方法
const originalConsole = {
  log: console.log.bind(console),
  error: console.error.bind(console),
  warn: console.warn.bind(console),
  info: console.info.bind(console),
  debug: console.debug.bind(console),
}

// 标记是否正在处理日志，防止递归
let isLogging = false

// 模块导入时自动初始化，无需手动调用
initLogger()

async function initLogger(): Promise<void> {
  // 注意：不再调用 attachConsole()，后端日志不会转发到前端

  // 拦截 console 方法，同时写浏览器控制台和日志文件
  console.log = (...args: unknown[]) => {
    originalConsole.log(...args)
    if (!isLogging) {
      isLogging = true
      tauriInfo(formatArgs(args)).catch(() => {}).finally(() => { isLogging = false })
    }
  }

  console.error = (...args: unknown[]) => {
    originalConsole.error(...args)
    if (!isLogging) {
      isLogging = true
      tauriError(formatArgs(args)).catch(() => {}).finally(() => { isLogging = false })
    }
  }

  console.warn = (...args: unknown[]) => {
    originalConsole.warn(...args)
    if (!isLogging) {
      isLogging = true
      tauriWarn(formatArgs(args)).catch(() => {}).finally(() => { isLogging = false })
    }
  }

  console.info = (...args: unknown[]) => {
    originalConsole.info(...args)
    if (!isLogging) {
      isLogging = true
      tauriInfo(formatArgs(args)).catch(() => {}).finally(() => { isLogging = false })
    }
  }

  console.debug = (...args: unknown[]) => {
    originalConsole.debug(...args)
    if (!isLogging) {
      isLogging = true
      tauriDebug(formatArgs(args)).catch(() => {}).finally(() => { isLogging = false })
    }
  }
}



/** 将多参数序列化为单字符串 */
function formatArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg
      try {
        return JSON.stringify(arg)
      } catch {
        return String(arg)
      }
    })
    .join(' ')
}
