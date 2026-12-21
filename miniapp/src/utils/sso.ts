// 统一登录（ai-native-id）扫码确认接口。只在小程序码登录确认页使用。
// 需要在小程序后台把 SSO_BASE 加入 request 合法域名。
export const SSO_BASE = 'https://sso.niuwancheng.cn'

export interface ScanInfo {
  ok: boolean
  error?: string
  purpose?: 'login' | 'bind'
  site?: string
  brand?: string
  dest?: string
  account?: string
  expires_in?: number
  device?: string
  bound?: boolean
  wechat?: 'free' | 'mine' | 'taken' | 'other'
  detail?: string
}

export interface ConfirmResult {
  ok: boolean
  error?: string
  result?: 'login' | 'bound' | 'cancelled'
  name?: string
  detail?: string
}

function post<T>(path: string, data: Record<string, string>): Promise<T> {
  return new Promise((resolve) => {
    uni.request({
      url: SSO_BASE + path,
      method: 'POST',
      header: { 'content-type': 'application/x-www-form-urlencoded' },
      data,
      timeout: 10000,
      success: (res) => {
        const body = res.data as any
        if (body && typeof body === 'object' && 'ok' in body) resolve(body as T)
        else resolve({ ok: false, error: 'http_' + res.statusCode } as unknown as T)
      },
      // 把微信给的失败原因带出来（如 url not in domain list、ssl hand shake error），便于排查
      fail: (e: any) => resolve({ ok: false, error: 'network', detail: String((e && e.errMsg) || '').slice(0, 120) } as unknown as T)
    })
  })
}

// 先取一次 wx.login 的 code 一起发给服务端，用于提前显示「会登录到哪个账号 / 这个微信能否绑定」。取不到也照常读取。
export function scan(scene: string): Promise<ScanInfo> {
  return new Promise((resolve) => {
    const go = (code?: string) => post<ScanInfo>('/api/wxmp/scan', code ? { scene, code } : { scene }).then(resolve)
    uni.login({ provider: 'weixin', success: (r) => go(r.code), fail: () => go() })
  })
}

export const cancel = (scene: string) =>
  post<ConfirmResult>('/api/wxmp/confirm', { scene, decision: 'cancel' })

export function confirm(scene: string): Promise<ConfirmResult> {
  return new Promise((resolve) => {
    uni.login({
      provider: 'weixin',
      success: (r) => {
        if (!r.code) return resolve({ ok: false, error: 'wx_login' })
        post<ConfirmResult>('/api/wxmp/confirm', { scene, code: r.code, decision: 'confirm' }).then(resolve)
      },
      fail: () => resolve({ ok: false, error: 'wx_login' })
    })
  })
}

const MESSAGES: Record<string, string> = {
  invalid: '二维码无效，请在网页上重新获取',
  expired: '二维码已过期，请在网页上重新获取',
  used: '这个二维码已经用过了',
  cancelled: '已取消',
  unbound: '这个微信还没有绑定账号。请先在网页上用登录名和口令登录，到账号页「绑定微信」',
  taken: '这个微信已绑定其他账号',
  other: '你的账号已绑定另一个微信，请先在网页上解绑',
  conflict: '无法绑定这个微信',
  too_many: '操作太频繁，请稍后再试',
  wechat_failed: '微信登录失败，请重试',
  wx_login: '微信登录失败，请重试',
  network: '网络不可用，请检查后重试'
}

export const errorText = (code?: string, detail?: string) =>
  (MESSAGES[code || ''] || '出错了，请在网页上重新获取二维码') + (detail ? `（${detail}）` : '')
