# 天气台 · Weather Station

一个漂浮岛屿场景 + 情绪天气记录 + 160 张固定卡牌的本地优先 Web 应用。

**在线体验：** https://jing-xl-xl.github.io/weather-station/

**源码仓库：** https://github.com/Jing-xl-xl/weather-station

![Weather Station](https://jing-xl-xl.github.io/weather-station/icon-512.png)

## 快速开始

要求：Node.js 22 LTS、npm 10+。

```bash
git clone https://github.com/Jing-xl-xl/weather-station.git
cd weather-station/prototype
npm ci
npm run dev
```

打开终端输出的本地地址，默认是：

```txt
http://127.0.0.1:5173/
```

生产构建：

```bash
npm run build
npm run preview
```

完整安装、子路径部署、GitHub Pages 和离线说明见：

- [应用说明与本地部署](prototype/README.md)
- [部署说明](DEPLOY.md)
- [卡牌交付规范](docs/card-deck-spec.md)

## 重要说明

这是纯静态、本地优先的公开应用：

- 无需注册；
- 日记、卡册、报告和设置默认只保存在当前浏览器；
- 不填写 DeepSeek API Key 也能使用本地关键词分析；
- 填写 Key 后，当次文字和情绪会由浏览器直接发送给 DeepSeek；
- Key 只保存在本机，不经过本站服务器，也不会上传到 GitHub；
- API 费用由用户自己的 DeepSeek 账号承担；
- 请使用单独的、有限额的 Key，不要使用主账号高权限 Key；
- 不要输入密码、身份证、住址、医疗记录等敏感信息。

AI 输出仅用于自我记录和情绪整理，不构成心理诊断、医疗建议或治疗。  
如果处于危机状态，请联系信任的人或当地紧急支持资源。

详细数据流向见 [PRIVACY.md](PRIVACY.md)。

## 特性

- 5 个场景 × 8 种天气 × 4 个时间，共 160 张固定卡牌；
- Three.js 漂浮岛、天气过渡和减少动态模式；
- 本地记录、卡册、报告、收藏和导出；
- 可选 DeepSeek 情绪分析；
- PWA / Service Worker 离线缓存；
- 160 张缩略图默认离线可用；
- 可选完整离线卡册（160 张全图，约 92.3MB）。

## 浏览器

建议使用桌面版 Chrome / Safari。  
Service Worker 和离线能力需要 HTTPS 或 localhost；开发模式不会注册 Service Worker。

## 目录

```txt
prototype/          应用源码、卡图、字体、Service Worker
docs/               卡牌规范和样式文档
.github/workflows/  GitHub Pages 部署
DEPLOY.md           部署说明
PRIVACY.md          隐私和数据流说明
```

## 许可

本仓库目前没有统一的代码 LICENSE。卡图、字体和第三方依赖各有自己的来源与许可；在复制、再分发或商用前，请先确认对应授权，不要默认视为可自由商用。

字体子集使用 LXGW WenKai，许可证见 `prototype/public/fonts/OFL-LXGW.txt`。
