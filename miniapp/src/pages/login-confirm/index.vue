<script setup lang="ts">
// 网页扫码登录 / 绑定微信的确认页：由统一登录生成的小程序码打开，参数 scene 是一次性会话编号。
import { onLoad } from '@dcloudio/uni-app'
import { ref } from 'vue'
import { cancel, confirm, errorText, scan, type ScanInfo } from '../../utils/sso'

type Phase = 'loading' | 'ask' | 'working' | 'done' | 'cancelled' | 'error'

const phase = ref<Phase>('loading')
const info = ref<ScanInfo | null>(null)
const message = ref('')
let scene = ''

onLoad(async (options: any) => {
  scene = decodeURIComponent((options && options.scene) || '')
  if (!scene) {
    phase.value = 'error'
    message.value = '请在网页上点「微信扫码登录」，再用微信扫描页面上的小程序码'
    return
  }
  const r = await scan(scene)
  if (!r.ok) {
    phase.value = 'error'
    message.value = errorText(r.error, r.detail)
    return
  }
  info.value = r
  phase.value = 'ask'
})

const onConfirm = async () => {
  if (phase.value !== 'ask') return
  phase.value = 'working'
  const r = await confirm(scene)
  if (r.ok) {
    phase.value = 'done'
    message.value = r.result === 'bound' ? '已绑定。回到网页继续' : '已确认登录，请回到网页'
    return
  }
  if (r.error === 'wechat_failed' || r.error === 'wx_login' || r.error === 'network') {
    phase.value = 'ask'                       // 可以再试一次
    uni.showModal({ title: '没有完成', content: errorText(r.error, r.detail), showCancel: false })
    return
  }
  phase.value = 'error'
  message.value = errorText(r.error, r.detail)
}

const onCancel = async () => {
  if (phase.value !== 'ask') return
  phase.value = 'working'
  await cancel(scene)
  phase.value = 'cancelled'
  message.value = '已取消，网页不会登录'
}

const goHome = () => uni.switchTab({ url: '/pages/home/index' })
</script>

<template>
  <view class="page">
    <view class="header">
      <text class="logo">$ sso confirm</text>
      <text class="title">{{ info && info.purpose === 'bind' ? '绑定微信' : '确认网页登录' }}</text>
    </view>

    <view v-if="phase === 'loading'" class="card"><text class="desc">正在读取…</text></view>

    <view v-else-if="phase === 'ask' || phase === 'working'" class="card">
      <text class="k">{{ info && info.purpose === 'bind' ? '正在绑定到账号' : '正在登录' }}</text>
      <text class="v">{{ info && info.purpose === 'bind' ? info.account : (info && info.brand) }}</text>
      <text class="k">网站</text>
      <text class="v mono">{{ info && info.site }}</text>
      <block v-if="info && info.purpose !== 'bind' && info.dest">
        <text class="k">登录后进入</text>
        <text class="v">{{ info.dest }}</text>
      </block>
      <text class="warn">只有在你自己的电脑上点了「{{ info && info.purpose === 'bind' ? '绑定微信' : '微信扫码登录' }}」时才确认。别人发来的二维码不要确认。</text>
      <button class="btn primary" :loading="phase === 'working'" :disabled="phase === 'working'" @tap="onConfirm">
        {{ info && info.purpose === 'bind' ? '确认绑定' : '确认登录' }}
      </button>
      <button class="btn" :disabled="phase === 'working'" @tap="onCancel">取消</button>
    </view>

    <view v-else class="card">
      <text class="desc" :class="phase === 'done' ? 'ok' : (phase === 'error' ? 'bad' : '')">{{ message }}</text>
      <button class="btn" @tap="goHome">返回首页</button>
    </view>
  </view>
</template>

<style scoped lang="scss">
.page { min-height: 100vh; padding: 48rpx 32rpx 32rpx; }
.header { margin-bottom: 40rpx; }
.logo { display: block; font-family: "SF Mono", Menlo, monospace; font-size: 24rpx; color: #7ee787; margin-bottom: 24rpx; }
.title { display: block; font-size: 44rpx; font-weight: 700; color: #e6edf3; }
.card { padding: 32rpx 28rpx; background: #161b22; border: 1rpx solid #30363d; border-radius: 12rpx; }
.k { display: block; font-size: 24rpx; color: #8b949e; margin-top: 8rpx; }
.v { display: block; font-size: 32rpx; color: #e6edf3; margin: 6rpx 0 20rpx; word-break: break-all; }
.mono { font-family: "SF Mono", Menlo, monospace; }
.desc { display: block; font-size: 28rpx; line-height: 1.75; color: #c9d1d9; margin-bottom: 32rpx; }
.desc.ok { color: #7ee787; }
.desc.bad { color: #ff7b72; }
.warn { display: block; font-size: 24rpx; line-height: 1.6; color: #d29922; margin: 8rpx 0 32rpx; }
.btn { margin-top: 20rpx; font-size: 30rpx; background: #21262d; color: #c9d1d9; border: 1rpx solid #30363d; }
.btn.primary { background: #238636; color: #ffffff; border-color: #238636; }
</style>
