'use strict'

const mineflayer = require('mineflayer')
const fs = require('node:fs')
const path = require('node:path')

function env(name, fallback = '') {
  const value = process.env[name]
  return value === undefined || value === '' ? fallback : value
}

function numberEnv(name, fallback, min = 0, max = 600000) {
  const raw = env(name, String(fallback))
  const value = Number(raw)
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${name} phải là số từ ${min} đến ${max}.`)
  }
  return value
}

const host = env('MC_HOST', 'java.kingmc.vn')
const port = numberEnv('MC_PORT', 25565, 1, 65535)
const version = env('MC_VERSION', '1.21.11')
const username = env('MC_USERNAME')
const auth = env('MC_AUTH', 'microsoft')
const cacheDir = env('AUTH_CACHE_DIR', '/data/minecraft-auth')
const initialDelay = numberEnv('INITIAL_DELAY_MS', 3000)
const loginDelay = numberEnv('LOGIN_DELAY_MS', 5000)
const serverDelay = numberEnv('SERVER_COMMAND_DELAY_MS', 8000)
const homeDelay = numberEnv('HOME_COMMAND_DELAY_MS', 15000)
const serverCommand = env('SERVER_COMMAND', '/server kingsmp').trim()
const homeCommand = env('HOME_COMMAND', '/home base').trim()
const serverLoginCommand = env('SERVER_LOGIN_COMMAND').trim()
const serverPassword = env('SERVER_PASSWORD')

if (!username) {
  console.error('[FATAL] Thiếu biến MC_USERNAME (email tài khoản Microsoft sở hữu Minecraft Java).')
  process.exit(2)
}
if (auth !== 'microsoft') {
  console.error('[FATAL] Gói này chỉ hỗ trợ đăng nhập Microsoft; đặt MC_AUTH=microsoft.')
  process.exit(2)
}
if (serverLoginCommand && !serverPassword) {
  console.error('[FATAL] Có SERVER_LOGIN_COMMAND nhưng thiếu SERVER_PASSWORD trong Railway Variables.')
  process.exit(2)
}
if (!serverLoginCommand && serverPassword) {
  console.warn('[WARN] Có SERVER_PASSWORD nhưng không có SERVER_LOGIN_COMMAND; mật khẩu server sẽ không được sử dụng.')
}

fs.mkdirSync(cacheDir, { recursive: true })

console.log('==================================================')
console.log('[CONFIG] Minecraft Java AFK worker')
console.log(`[CONFIG] Server: ${host}:${port}`)
console.log(`[CONFIG] Protocol version: ${version}`)
console.log(`[CONFIG] Account: ${username}`)
console.log(`[CONFIG] Auth cache: ${cacheDir}`)
console.log('[CONFIG] Mode: đứng yên; không farm, không combat, không anti-idle.')
console.log('==================================================')

let receivedKick = false
let commandSequenceStarted = false
let isStopping = false

const bot = mineflayer.createBot({
  host,
  port,
  username,
  auth,
  version,
  profilesFolder: cacheDir,
  hideErrors: false,
  checkTimeoutInterval: 30000
})

function stop(code, message) {
  if (isStopping) return
  isStopping = true
  if (message) console.log(message)
  // Exit normally on an explicit server kick/rejection so Railway's
  // ON_FAILURE restart policy does not repeatedly reconnect after a kick.
  setTimeout(() => process.exit(code), 250)
}

function sendCommand(command, label) {
  if (!command) return
  if (!bot.player) {
    console.warn(`[WARN] Chưa có player; bỏ qua ${label}.`)
    return
  }
  console.log(`[ACTION] Gửi ${label}.`)
  bot.chat(command)
}

bot.once('login', () => {
  console.log('[LOGIN] Đã xác thực và bắt đầu kết nối tới máy chủ.')
})

bot.once('spawn', () => {
  if (commandSequenceStarted) return
  commandSequenceStarted = true
  console.log('[ONLINE] Bot đã xuất hiện trong thế giới/server lobby.')
  console.log(`[WAIT] Chờ ${initialDelay} ms trước chuỗi lệnh cấu hình.`)

  setTimeout(() => {
    if (isStopping) return

    if (serverLoginCommand) {
      const loginCommand = serverLoginCommand.replaceAll('{password}', serverPassword)
      sendCommand(loginCommand, 'lệnh xác thực server')
    }

    setTimeout(() => {
      if (isStopping) return
      if (serverCommand) sendCommand(serverCommand, 'lệnh vào KingSMP')

      setTimeout(() => {
        if (isStopping) return
        sendCommand(homeCommand, 'lệnh về base')
        console.log('[AFK] Đã gửi lệnh về base. Bot sẽ đứng yên và không tự di chuyển.')
      }, homeDelay)
    }, serverLoginCommand ? loginDelay : serverDelay)
  }, initialDelay)
})

bot.on('messagestr', (message) => {
  // Server feedback is useful for troubleshooting; credentials are never logged.
  console.log(`[CHAT] ${message}`)
})

bot.on('kicked', (reason) => {
  receivedKick = true
  console.error('[KICKED] Máy chủ đã ngắt bot. Không tự kết nối lại sau kick.')
  if (typeof reason === 'string') console.error(`[KICKED] Lý do: ${reason}`)
  else if (reason) console.error('[KICKED] Có thông tin lý do trong log sự kiện.')
  stop(0)
})

bot.on('error', (error) => {
  console.error(`[ERROR] ${error && error.message ? error.message : String(error)}`)
})

bot.on('end', (reason) => {
  if (receivedKick || isStopping) return
  console.error(`[DISCONNECTED] Kết nối kết thúc${reason ? `: ${String(reason)}` : ''}`)
  // Non-zero exit allows Railway ON_FAILURE to recover from transient
  // network/process failures. Explicit kicks above exit with code 0.
  stop(1)
})

process.on('SIGTERM', () => {
  console.log('[STOP] Railway yêu cầu dừng worker.')
  try { bot.quit('Worker stopping') } catch (_) {}
  stop(0)
})

process.on('SIGINT', () => {
  console.log('[STOP] Nhận Ctrl+C.')
  try { bot.quit('Worker stopping') } catch (_) {}
  stop(0)
})
