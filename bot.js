'use strict'

const mineflayer = require('mineflayer')
const fs = require('node:fs')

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
const username = env('MC_USERNAME', 'botran')
const auth = env('MC_AUTH', 'offline').toLowerCase()
const cacheDir = env('AUTH_CACHE_DIR', '/data/minecraft-auth')
const initialDelay = numberEnv('INITIAL_DELAY_MS', 3000)
const loginDelay = numberEnv('LOGIN_DELAY_MS', 7000)
const serverDelay = numberEnv('SERVER_COMMAND_DELAY_MS', 10000)
const homeDelay = numberEnv('HOME_COMMAND_DELAY_MS', 15000)
const serverCommand = env('SERVER_COMMAND', '/server kingsmp').trim()
const homeCommand = env('HOME_COMMAND', '/home base').trim()
const serverLoginCommand = env('SERVER_LOGIN_COMMAND', '/login {password}').trim()
const serverPassword = env('SERVER_PASSWORD')

if (!username) {
  console.error('[FATAL] Thiếu MC_USERNAME.')
  process.exit(2)
}
if (!['offline', 'microsoft'].includes(auth)) {
  console.error('[FATAL] MC_AUTH chỉ nhận offline hoặc microsoft.')
  process.exit(2)
}
if (serverLoginCommand && serverLoginCommand.includes('{password}') && !serverPassword) {
  console.error('[FATAL] Thiếu SERVER_PASSWORD trong Railway Variables.')
  process.exit(2)
}
if (serverPassword && !serverLoginCommand.includes('{password}')) {
  console.warn('[WARN] SERVER_PASSWORD đang được đặt nhưng SERVER_LOGIN_COMMAND không chứa {password}.')
}

// Only create a persistent auth directory when Microsoft auth is selected.
if (auth === 'microsoft') fs.mkdirSync(cacheDir, { recursive: true })

console.log('==================================================')
console.log('[CONFIG] Minecraft Java AFK worker')
console.log(`[CONFIG] Server: ${host}:${port}`)
console.log(`[CONFIG] Protocol version: ${version}`)
console.log(`[CONFIG] Minecraft name: ${username}`)
console.log(`[CONFIG] Authentication: ${auth}`)
if (auth === 'microsoft') console.log(`[CONFIG] Auth cache: ${cacheDir}`)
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
  ...(auth === 'microsoft' ? { profilesFolder: cacheDir } : {}),
  hideErrors: false,
  checkTimeoutInterval: 30000
})

function stop(code, message) {
  if (isStopping) return
  isStopping = true
  if (message) console.log(message)
  // An explicit server kick exits normally so Railway ON_FAILURE does not
  // repeatedly reconnect after a server rejection.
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
  console.log('[LOGIN] Minecraft protocol login đã hoàn tất; đang chờ server spawn.')
})

bot.once('spawn', () => {
  if (commandSequenceStarted) return
  commandSequenceStarted = true
  console.log('[ONLINE] Bot đã xuất hiện trong lobby/thế giới.')
  console.log(`[WAIT] Chờ ${initialDelay} ms trước chuỗi lệnh.`)

  setTimeout(() => {
    if (isStopping) return

    if (serverLoginCommand) {
      const loginCommand = serverLoginCommand.replaceAll('{password}', serverPassword)
      sendCommand(loginCommand, 'lệnh xác thực KingMC')
    }

    setTimeout(() => {
      if (isStopping) return
      if (serverCommand) sendCommand(serverCommand, 'lệnh vào KingSMP')

      setTimeout(() => {
        if (isStopping) return
        sendCommand(homeCommand, 'lệnh về base')
        console.log('[AFK] Đã gửi lệnh về base. Bot sẽ đứng yên, không tự di chuyển.')
      }, homeDelay)
    }, serverLoginCommand ? loginDelay : serverDelay)
  }, initialDelay)
})

bot.on('messagestr', (message) => {
  // Do not allow a server-echoed login command/password into Railway logs.
  let safeMessage = String(message)
  if (serverPassword) safeMessage = safeMessage.split(serverPassword).join('[REDACTED]')
  console.log(`[CHAT] ${safeMessage}`)
})

bot.on('kicked', (reason) => {
  receivedKick = true
  console.error('[KICKED] Máy chủ đã ngắt bot. Không tự kết nối lại sau kick.')
  if (typeof reason === 'string') {
    const safeReason = serverPassword ? reason.split(serverPassword).join('[REDACTED]') : reason
    console.error(`[KICKED] Lý do: ${safeReason}`)
  } else if (reason) {
    console.error('[KICKED] Có thông tin lý do trong log sự kiện.')
  }
  stop(0)
})

bot.on('error', (error) => {
  const message = error && error.message ? error.message : String(error)
  const safeMessage = serverPassword ? message.split(serverPassword).join('[REDACTED]') : message
  console.error(`[ERROR] ${safeMessage}`)
})

bot.on('end', (reason) => {
  if (receivedKick || isStopping) return
  console.error(`[DISCONNECTED] Kết nối kết thúc${reason ? `: ${String(reason)}` : ''}`)
  // Transient network/process failures can be handled by Railway ON_FAILURE.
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
