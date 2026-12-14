import { Schema } from '@auto-mas/plugin-sdk/server/schema'
import { channelFeature, eventFields, httpAddress, notificationJson, notificationText, postJson } from './shared/notifications/channel.ts'
import { NotificationError } from '@auto-mas/plugin-sdk/server/notifications/service'

const Config = Schema.object({
  endpoint: Schema.string().required().description('Koishi Satori 服务器地址，包含配置的路径前缀'),
  token: Schema.string().role('secret').default('').description('Satori 访问令牌'),
  platform: Schema.string().required().description('机器人所在平台'),
  userId: Schema.string().required().description('机器人账号 ID'),
  channelId: Schema.string().required().description('接收消息的频道 ID'),
  ...eventFields,
})

export default function createFeature() {
  return channelFeature({ id: 'notification-satori', name: 'Koishi Satori 通知', description: '通过 Satori 转发到已连接的机器人频道', config: Config,
    routable: true, target: { label: '频道 ID', placeholder: '留空发到渠道配置的频道' },
    async send(config, message, signal, target) {
      const url = httpAddress(config.endpoint)
      url.pathname = `${url.pathname.replace(/\/+$/u, '').replace(/\/v1$/u, '')}/v1/message.create`
      const content = notificationText(message).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
      const response = await postJson(url, { channel_id: (message.type === 'test' || !target ? config.channelId : target).trim(), content }, signal, {
        'Satori-Platform': config.platform.trim(), 'Satori-User-ID': config.userId.trim(),
        ...(config.token ? { Authorization: `Bearer ${config.token}` } : {}),
      })
      const result = await notificationJson(response)
      if (!Array.isArray(result) || !result.length) throw new NotificationError('Satori 未返回发送回执')
      return 'sent'
    },
  })
}
