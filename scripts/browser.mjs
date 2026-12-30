import { chromium } from 'playwright-core'

export async function openBrowser() {
  const executablePath = process.env.BROWSER_PATH
  const channel = executablePath
    ? undefined
    : process.env.BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : 'chrome')
  return chromium.launch({ executablePath, channel, headless: true, args: ['--enable-unsafe-swiftshader'] })
}
