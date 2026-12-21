<script setup lang="ts">
// 扫码确认页：电脑上的统一登录（sso.niuwancheng.cn）生成小程序码，用户在这里确认「登录」或「绑定微信」。
// 参数 scene 是一次性会话编号；电脑端凭自己的会话密钥取结果，这里只负责确认或取消。
import { onLoad } from '@dcloudio/uni-app'
import { computed, ref } from 'vue'
import { cancel, confirm, scan, type ScanInfo } from '../../utils/sso'

type Phase = 'loading' | 'ask' | 'working' | 'result'
type Tone = 'ok' | 'warn' | 'off'

const phase = ref<Phase>('loading')
const info = ref<ScanInfo | null>(null)
const result = ref<{ tone: Tone; title: string; text: string; detail?: string; retry?: boolean }>({ tone: 'ok', title: '', text: '' })
let scene = ''

const isBind = computed(() => info.value?.purpose === 'bind')
const icons: Record<Tone, string> = { ok: '/static/sso/ok.svg', warn: '/static/sso/warn.svg', off: '/static/sso/off.svg' }

// 错误码 → 标题与说明（不把内部错误码直接给用户看；微信给的原因放在「详细原因」里）
const OUTCOMES: Record<string, { tone: Tone; title: string; text: string; retry?: boolean }> = {
  invalid: { tone: 'warn', title: '二维码无效', text: '请在电脑上刷新二维码后重新扫码。' },
  expired: { tone: 'warn', title: '二维码已过期', text: '二维码 5 分钟内有效。请在电脑上点「重新获取」后再扫。' },
  used: { tone: 'warn', title: '二维码已使用', text: '每个二维码只能确认一次。请在电脑上重新获取。' },
  cancelled: { tone: 'off', title: '已取消', text: '电脑上的这次操作不会生效。' },
  unbound: { tone: 'warn', title: '这个微信还没有绑定账号', text: '请先在电脑上用登录名和口令登录，到账号页点「绑定微信」，之后就可以扫码登录。' },
  taken: { tone: 'warn', title: '这个微信已绑定其他账号', text: '一个微信只能绑定一个账号。请换一个微信，或先在原账号里解绑。' },
  other: { tone: 'warn', title: '账号已绑定另一个微信', text: '请先在电脑上的账号页解绑原来的微信，再重新绑定。' },
  conflict: { tone: 'warn', title: '无法绑定这个微信', text: '这个微信已绑定其他账号，或你的账号已绑定另一个微信。' },
  too_many: { tone: 'warn', title: '操作太频繁', text: '请稍等一分钟再试。', retry: true },
  wechat_failed: { tone: 'warn', title: '没有完成', text: '微信登录没有成功，请重试。', retry: true },
  wx_login: { tone: 'warn', title: '没有完成', text: '微信登录没有成功，请重试。', retry: true },
  network: { tone: 'warn', title: '网络不可用', text: '请检查网络后重试。', retry: true }
}

const showOutcome = (code?: string, detail?: string) => {
  const o = OUTCOMES[code || ''] || { tone: 'warn' as Tone, title: '没有完成', text: '请在电脑上重新获取二维码后再试。' }
  result.value = { ...o, detail }
  phase.value = 'result'
}

const load = async () => {
  phase.value = 'loading'
  const r = await scan(scene)
  if (!r.ok) return showOutcome(r.error, r.detail)
  info.value = r
  if (r.purpose === 'bind') uni.setNavigationBarTitle({ title: '绑定微信' })
  // 提前知道结果的情况直接说明，不让用户点了确认才发现
  if (r.purpose === 'login' && r.bound === false) return showOutcome('unbound')
  if (r.purpose === 'bind' && (r.wechat === 'taken' || r.wechat === 'other')) return showOutcome(r.wechat)
  phase.value = 'ask'
}

onLoad((options: any) => {
  scene = decodeURIComponent((options && options.scene) || '')
  if (!scene) {
    result.value = { tone: 'warn', title: '请从电脑上扫码', text: '在电脑上打开登录页，点「微信扫码登录」，再用微信扫描页面上的小程序码。' }
    phase.value = 'result'
    return
  }
  load()
})

const onConfirm = async () => {
  if (phase.value !== 'ask') return
  phase.value = 'working'
  const r = await confirm(scene)
  if (r.ok) {
    result.value = r.result === 'bound'
      ? { tone: 'ok', title: '微信已绑定', text: `已绑定到账号「${info.value?.account || ''}」。以后可以用这个微信扫码登录。` }
      : { tone: 'ok', title: '已确认登录', text: '请回到电脑上继续，页面会自动进入。' }
    phase.value = 'result'
    return
  }
  const o = OUTCOMES[r.error || '']
  if (o && o.retry && r.error !== 'too_many') {
    phase.value = 'ask'                       // 可直接再点一次确认
    uni.showModal({ title: o.title, content: o.text + (r.detail ? `\n详细原因：${r.detail}` : ''), showCancel: false })
    return
  }
  showOutcome(r.error, r.detail)
}

const onCancel = async () => {
  if (phase.value !== 'ask') return
  phase.value = 'working'
  await cancel(scene)
  showOutcome('cancelled')
}

const onRetry = () => (info.value ? (phase.value = 'ask') : load())
const goHome = () => uni.switchTab({ url: '/pages/home/index' })
</script>

<template>
  <view class="page">
    <!-- 站点：是谁在请求 -->
    <view class="site">
      <image class="logo" src="/static/sso/logo.svg" mode="aspectFit" />
      <text class="site-name">{{ (info && info.brand) || '统一登录' }}</text>
      <text class="site-host">{{ (info && info.site) || 'sso.niuwancheng.cn' }}</text>
      <text class="site-note">稻草小站作者的个人统一登录服务</text>
    </view>

    <view v-if="phase === 'loading'" class="state" aria-live="polite">
      <text class="state-text">正在读取登录请求…</text>
    </view>

    <block v-else-if="phase === 'ask' || phase === 'working'">
      <text class="headline">{{ isBind ? '绑定微信到这个账号？' : '在电脑上登录？' }}</text>
      <view class="box">
        <view class="row">
          <text class="k">{{ isBind ? '绑定到账号' : '登录账号' }}</text>
          <text class="v">{{ (info && info.account) || '确认后显示' }}</text>
        </view>
        <view v-if="!isBind && info && info.dest" class="row">
          <text class="k">登录后进入</text>
          <text class="v">{{ info.dest }}</text>
        </view>
        <view class="row">
          <text class="k">发起设备</text>
          <text class="v">{{ (info && info.device) || '未知' }}</text>
        </view>
        <view class="row last">
          <text class="k">有效时间</text>
          <text class="v">5 分钟内，只能确认一次</text>
        </view>
      </view>
      <view class="actions">
        <button class="btn primary" :loading="phase === 'working'" :disabled="phase === 'working'" @tap="onConfirm">
          {{ isBind ? '确认绑定' : '确认登录' }}
        </button>
        <button class="btn" :disabled="phase === 'working'" @tap="onCancel">取消</button>
      </view>
      <text class="safety">如果不是你本人刚在电脑上操作，请点「取消」。</text>
    </block>

    <view v-else class="result" aria-live="polite">
      <image class="result-icon" :src="icons[result.tone]" mode="aspectFit" />
      <text class="result-title">{{ result.title }}</text>
      <text class="result-text">{{ result.text }}</text>
      <text v-if="result.detail" class="result-detail">详细原因：{{ result.detail }}</text>
      <view class="actions">
        <button v-if="result.retry" class="btn primary" @tap="onRetry">重试</button>
        <button class="btn" @tap="goHome">返回稻草小站</button>
      </view>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page {
  min-height: 100vh;
  padding: 56rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
}

.site {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-bottom: 56rpx;
}
.logo { width: 112rpx; height: 112rpx; margin-bottom: 24rpx; }
.site-name { font-size: 34rpx; font-weight: 600; color: #e6edf3; }
.site-host { margin-top: 8rpx; font-family: "SF Mono", Menlo, monospace; font-size: 26rpx; color: #7ee787; word-break: break-all; text-align: center; }
.site-note { margin-top: 8rpx; font-size: 24rpx; color: #8b949e; text-align: center; }

.headline { display: block; font-size: 40rpx; font-weight: 700; color: #e6edf3; margin-bottom: 24rpx; }

.box {
  background: #161b22;
  border: 1rpx solid #30363d;
  border-radius: 16rpx;
  padding: 0 28rpx;
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 24rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid #21262d;
}
.row.last { border-bottom: none; }
.k { flex: none; font-size: 28rpx; color: #8b949e; }
.v { flex: 1; min-width: 0; text-align: right; font-size: 28rpx; color: #e6edf3; word-break: break-all; }

.actions { margin-top: 48rpx; display: flex; flex-direction: column; gap: 20rpx; }
.btn {
  width: 100%;
  margin: 0;
  min-height: 92rpx;
  line-height: 92rpx;
  font-size: 32rpx;
  border-radius: 12rpx;
  background: #21262d;
  color: #e6edf3;
  border: 1rpx solid #30363d;
}
.btn::after { border: none; }
.btn.primary { background: #238636; border-color: #2ea043; color: #ffffff; font-weight: 600; }
.btn[disabled] { opacity: 0.6; }

.safety { display: block; margin-top: 32rpx; font-size: 24rpx; line-height: 1.6; color: #8b949e; text-align: center; }

.state { flex: 1; display: flex; align-items: center; justify-content: center; padding-top: 80rpx; }
.state-text { font-size: 28rpx; color: #8b949e; }

.result { display: flex; flex-direction: column; align-items: center; text-align: center; }
.result-icon { width: 112rpx; height: 112rpx; margin-bottom: 28rpx; }
.result-title { font-size: 38rpx; font-weight: 700; color: #e6edf3; }
.result-text { margin-top: 16rpx; font-size: 28rpx; line-height: 1.7; color: #c9d1d9; }
.result-detail { margin-top: 16rpx; font-size: 24rpx; line-height: 1.6; color: #8b949e; word-break: break-all; }
.result .actions { width: 100%; }
</style>
