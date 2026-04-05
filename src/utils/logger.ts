import {
  info as tauriInfo,
  error as tauriError,
  warn as tauriWarn,
  debug as tauriDebug,
  attachConsole,
} from '@tauri-apps/plugin-log'

// 保存原始 console 方法
const originalConsole = {
  log: console.log.bind(console),
  error: console.error.bind(console),
  warn: console.warn.bind(console),
  info: console.info.bind(console),
  debug: console.debug.bind(console),
}

// 模块导入时自动初始化，无需手动调用
initLogger()

async function initLogger(): Promise<void> {

  // 将 Rust 后端日志转发到 webview 控制台
  await attachConsole()

  // 拦截 console 方法，同时写浏览器控制台和日志文件
  console.log = (...args: unknown[]) => {
    originalConsole.log(...args)
    tauriInfo(formatArgs(args)).catch(() => {})
  }

  console.error = (...args: unknown[]) => {
    originalConsole.error(...args)
    tauriError(formatArgs(args)).catch(() => {})
  }

  console.warn = (...args: unknown[]) => {
    originalConsole.warn(...args)
    tauriWarn(formatArgs(args)).catch(() => {})
  }

  console.info = (...args: unknown[]) => {
    originalConsole.info(...args)
    tauriInfo(formatArgs(args)).catch(() => {})
  }

  console.debug = (...args: unknown[]) => {
    originalConsole.debug(...args)
    tauriDebug(formatArgs(args)).catch(() => {})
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
