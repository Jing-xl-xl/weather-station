# 天气台 · 应用说明

天气台是一个漂浮场景 + 情绪天气记录 + 160 张固定卡牌的本地 Web 应用。

卡牌编号、名称、导出和资源质量以 [卡牌交付规范](../docs/card-deck-spec.md) 为准。


## 在线体验与隐私

在线体验：

```txt
https://jing-xl-xl.github.io/weather-station/
```

这是纯静态、本地优先的公开应用：

- 无需注册，日记和卡册默认只保存在当前浏览器；
- 不填写 DeepSeek API Key 也能使用本地关键词分析；
- 填写 Key 后，当次文字和情绪会由浏览器直接发送给 DeepSeek；
- Key 只保存在本机，不经过本站服务器，也不上传 GitHub；
- API 费用由用户自己的 DeepSeek 账号承担；
- AI 输出不构成心理诊断、医疗建议或治疗。

完整数据流见仓库根目录的 [PRIVACY.md](../PRIVACY.md)。

## 本地运行与部署

### 环境要求

- Node.js 22 LTS（与 GitHub Actions 一致）
- npm 10+
- 现代 Chrome / Safari
- 可选：macOS Safari 用于运行 `test:sw`

仓库包含 160 张卡图和缩略图，首次 clone 和安装需要一点时间。

### 获取代码

```bash
git clone https://github.com/Jing-xl-xl/weather-station.git
cd weather-station/prototype
```

只运行、不开发时可以使用浅克隆：

```bash
git clone --depth 1 https://github.com/Jing-xl-xl/weather-station.git
```

### 安装依赖

```bash
npm ci
```

使用 `npm ci` 而不是 `npm install`，以保证依赖版本与 `package-lock.json` 一致。

### 开发模式

```bash
npm run dev
```

默认地址：

```txt
http://127.0.0.1:5173/
```

开发模式不会注册 Service Worker，适合调试页面和动画，不用于验证离线缓存。

### 生产构建与预览

```bash
npm run build
npm run preview
```

构建输出：

```txt
prototype/dist/
```

预览默认端口：

```txt
http://127.0.0.1:5180/
```

Service Worker、`precache-manifest.json`、离线缓存和卡图路径应在这个模式下验证。

### 用普通静态服务器运行

不要直接双击 `dist/index.html` 用 `file://` 打开。

```bash
npx serve dist
```

或：

```bash
python3 -m http.server 4173 --directory dist
```

Service Worker 需要 HTTPS 或 localhost；局域网 HTTP 地址通常无法启用离线缓存。

### 子路径部署

如果站点部署在：

```txt
https://example.com/weather-station/
```

构建时指定 base：

```bash
PAGES_BASE=/weather-station/ npm run build
```

然后部署 `prototype/dist/`。

如果部署在域名根路径：

```txt
https://example.com/
```

可以不设置 `PAGES_BASE`，默认就是 `/`。

注意事项：

- base 必须以 `/` 开头并以 `/` 结尾；
- base 错误会导致 JS、CSS、卡图和 Service Worker 404；
- GitHub Actions 会根据仓库名自动设置子路径。

### GitHub Pages

仓库已包含：

```txt
.github/workflows/deploy.yml
```

推送到 `main` 后，Actions 会：

1. 在 `prototype` 目录执行 `npm ci`、`npm run test:cards`、`npm run build`；
2. 生成 `precache-manifest.json`；
3. 上传 `prototype/dist`；
4. 部署到 GitHub Pages。

首次使用时，仓库设置中的 Pages Source 应选择 **GitHub Actions**。

### Netlify / Cloudflare Pages / Vercel

构建配置：

```txt
Root directory: prototype
Build command: npm ci && npm run build
Publish directory: dist
Node version: 22
```

如果平台部署在子路径，同样需要设置 `PAGES_BASE`。

### DeepSeek API Key

不填写 Key：

```txt
本地关键词解析
不联网
不产生 API 费用
```

填写 Key：

```txt
浏览器直接请求 https://api.deepseek.com
当次文字会发送给 DeepSeek
费用由用户自己的 DeepSeek 账号承担
```

自部署注意：

- 不要把站长 Key 嵌入前端；
- 不要做共享 Key 或免费代理；
- 不要提交 `.env`、Key 或截图；
- 如果更换域名，需要测试 DeepSeek CORS；
- 远程请求失败时会回退本地分析；
- 用户应使用单独的、有限额的 Key。

### 离线与 PWA

离线能力只在生产构建中生效，并且需要：

```txt
HTTPS 或 localhost
```

首次在线打开后：

1. Service Worker 预缓存 app shell；
2. 空闲时预热 160 张缩略图；
3. 最近全图最多缓存 80 张；
4. 设置页可手动下载完整 160 张全图（约 92.3MB）。

完整卡册默认不自动下载。移动网络下请注意流量。

### 更新

```bash
git pull --ff-only
npm ci
npm run test:cards
npm run build
```

如果更新了卡图、字体、Service Worker 或缓存策略，需要同步升级缓存版本。

### 常见问题

**页面空白 / JS 404**
检查部署路径与 `PAGES_BASE` 是否一致。

**卡图 404**
确认 `public/cards/` 已随构建发布，并且访问路径带有正确 base。

**离线不生效**
确认使用生产构建、HTTPS 或 localhost、首次在线加载过，并且没有禁用 Service Worker。

**DeepSeek 请求失败**
检查 Key、账户余额/限额、网络、CORS 和浏览器控制台。失败后应用会回退本地分析。

**导出的签牌模糊**
高清导出必须使用全图；全图未缓存时应用会阻止低清导出。

**换端口后记录消失**
localStorage、IndexedDB 和 Service Worker 都按 origin 隔离。5173、5180 和线上域名之间不共享数据。

### 目录结构

```txt
prototype/
  index.html
  src/
    main.js
    cards.js
    aiClient.js
    storage.js
    scenes/
  public/
    cards/
    decor/
    fonts/
    manifest.webmanifest
    sw.js
  scripts/
    verify-cards.mjs
    verify-sw.mjs
  vite.config.js
```

## Test

卡牌资产与目录校验：

```bash
npm run test:cards
```

Safari Service Worker 回归：

```bash
npm run test:sw
```

快速模式（跳过 85 张全图上限）：

```bash
npm run test:sw -- --quick
```

前置条件：`test:sw` 需要 macOS Safari 已开启「开发 → 允许远程自动化」。

## Offline

- 构建时生成 `precache-manifest.json`，Service Worker 预缓存 app shell；
- 160 张缩略图进入独立 `weather-station-thumbs-v1` 缓存；
- 全图进入 `weather-station-art-v1`，最多 80 张；
- 首次在线加载后空闲预热缩略图；
- 离线卡牌详情全图失败时回退缩略图；
- 离线未缓存全图时阻止低清导出；
- 离线 AI 直接走本地解析/模板总结；
- 设置页可手动下载完整离线卡册（160 张全图，约 92.3MB），支持暂停和清理。

## What is implemented

- **正交等轴测相机**：固定 45°，无透视。
- **漂浮岛**：5 层台地；中央双段大楼梯；门廊拱；后拱廊（3 拱）；主塔（珊瑚穹顶）+ 侧塔（薄荷穹顶）；水池/桥/瀑布；4 棵树 + 3 个仙人掌；2 座方尖碑；6 个壁龛；2 块纹样面板；灯笼 + 金鸟 + 浮石。
- **建筑细节**：台地檐口 + 阴影线；塔基座/双排窗/阳台/穹顶金肋；壁龛拱形窗楣；**侧立面 2 拱低拱廊**；**大楼梯分段侧墙/金扶手**；**立面壁柱**；水池涟漪/桥栏/桥拱；楼梯平台；门楣纹样。
- **模块化**：`BASE_SPEC`（台地 + 中轴）+ `SCENE_SPEC` + `slots` + `MODULES`；`MODULE_OPTIONS` 支持换塔/换门廊/换桥。
- **3 阶 ramp**：`MeshStandardMaterial.onBeforeCompile` 把直接光量化成 3 档；金/水保持平滑。
- **单页天气过渡**：1.8s 插值背景 CSS 变量、材质色、光色、雾、曝光、粒子透明度；不刷新页面。
- **自由旋转**：水平 360°，松手有惯性；滚轮/双指缩放；双击/0 复位。
- **动态元素**：小人常驻行走、小鸟绕塔、落石弹跳、偶然事件调度。
- **交互**：自定义光标、自由旋转 / 缩放 / 重置、点击物体打开底部中央模块托盘、拖拽 ghost 新增组件、场景热点、声音开关。
- **运动**：小精灵台阶高度 + 门内 portal；5 只燕子不规则路径 + 3D boids + 高度分层；落石固定步长碰撞；不使用完整物理引擎。
- **贴面金边**：不是悬空金线；长金线已删除。
- **背景**：深青绿 → 薄荷渐变 + 暖色径向光晕；CSS 暗角。
- **光照**：曝光 1.0；暖 key 2.0；冷 fill 0.7；暖 rim 0.5；环境光 0.9。
- **材质**：石面哑光；金降低 metalness；水低粗糙；树鼠尾草/薄荷。
- **微动效**：燕子、水面、浮石、落石、门内传送门；雨/雪/雾/闪电。
- **变体系统**：`VARIANTS` + `?variant=`；右上角 8 个天气分支。
- **模块切换**：左下角 TOWER / GATE / BRIDGE；URL 参数 `tower=dome|spire`、`gate=single|arcade`、`bridge=arch|flat`。


## Variants（同一个基础框架的八个天气分支）

浏览器右上角切换，或直接用 URL：

- `?variant=classic`：青绿 / 奶油 / 珊瑚，侧拱廊 + 水池
- `?variant=garden`：鼠尾草 / 奶油 / 青绿，种植槽 + 更多植物
- `?variant=rain`：深蓝冷色，雨线，灯笼更亮
- `?variant=fog`：低对比灰绿，浓雾
- `?variant=snow`：冷蓝灰，雪点
- `?variant=storm`：夜色，暴雨 + 闪电


## Module options

左下角切换：

- **TOWER**：`dome` / `spire`
- **GATE**：`single` / `arcade`
- **BRIDGE**：`arch` / `flat`

示例：[Spire + Arcade](http://127.0.0.1:5173/?variant=classic&tower=spire&gate=arcade)


## Controls

- **拖拽**：自由旋转 360°（无吸附，松手有惯性）。
- **滚轮 / 双指**：缩放 0.85×–1.6×。
- **双击 / 0 键 / ⌂ RESET**：回到正面并复位缩放。
- **点击模块**：显示名称，金色底环高亮。
- **点击小鸟**：起飞绕塔一圈。
- **点击落石**：从台地边缘掉落、弹跳。
- **点击小人**：暂停 / 继续行走。
- **+ ADD**：新增树 / 仙人掌 / 石头，带落下 + 回弹动画。
- **模块切换**：左下角 TOWER / GATE / BRIDGE，旧模块先退、新模块后进。
- 右上角：8 个天气分支，**单页切换，不刷新页面**。
- 点击塔 / 门 / 桥：底部中央浮出上下文托盘；选择后两段式过渡。
- **+ ADD**：拖出真实树/仙人掌/石头 ghost，拖到亮起的槽位松手放置；ghost 用对应模型，不是线框球。

## Living scene

- **小精灵**：0.45×，固定动作：从底部上台阶 → 走到门口 → 触发门内光晕 → 缩小消失 → 回到起点循环；速度 0.16。
- **金鸭**：保留为静态金色摆件，轻微 idle，不参与飞行；点击显示名称。
- **燕子 ×5**：岛外 5 条不规则闭合路径，3D boids + 高度分层（1.65–2.25）+ 垂直分离；速度更慢（15.8–19s/圈），振翅/滑翔、转弯侧倾；每 24s 左右有一次聚拢/散开。
- **落石**：1/60 固定步长，按台地高度碰撞，弹性/摩擦/旋转，停住后淡出复位。
- **门内动效**：大环 + 第二金环 + 核心 + 光晕 Sprite + 36 颗粒子 + 点光 + 角色上浮/缩小；在门前 clearance 内完成。
- **偶然事件**：主事件互斥（鸟/石），灯/看塔可叠加；按权重 + 冷却调度。
- `prefers-reduced-motion` 时关闭自动事件。

## Architecture

- `BASE_SPEC`：5 层台地 + 中轴（大楼梯 / 门廊 / 主塔 / 侧塔）的数据定义。
- `VARIANTS`：色盘、背景、光照、曝光、天气、模块选择。
- `SCENE_SPEC` + `MODULES`：侧拱廊 / 种植槽 / 水池细节按槽位挂载。
- `userData`：模块 ID / 槽位 / 显示名称 / interactive，供点击与后续换装使用。

## Performance

- 关闭 `preserveDrawingBuffer`；DPR 上限 1.5；阴影 1024。
- 鸟/金鸭/浮石不投阴影；不可见热区不参与渲染。
- 雨/雪透明度为 0 时跳过更新；减少 HUD 的 backdrop blur。

## Remaining

- 传送门仍是 fade + scale + 粒子，不是 noise dissolve。
- 模块托盘在小屏可能与 +ADD 挤在一起。
- boids 仍有少量 Vector3 分配；已改固定 1/60 步长。

## Findings

### What works

- 去掉水晶球后，背景/建筑/光线都更清楚，画面从“桃色泡泡”变成“漂浮小世界”。
- 冷青绿背景 + 暖奶油建筑，终于有冷暖对比，建筑从背景里跳出来。
- 台地檐口/阴影线/壁龛/拱廊让细节更像“建筑”，而不是随机小物件。
- 构建仍可控：`npm run build` 通过。

### What needs work

- **细节密度仍低于参考图**：下一轮加“建筑化细节”（连续拱廊、柱式、窗龛、台阶侧墙），不是加小物件。
- **中轴还不够强**：大楼梯 → 门廊 → 主塔的视觉引导可以更明确。
- **树/仙人掌造型基础**：需要 3–4 种固定造型和统一高度节奏。
- **光照仍是连续渐变**：下一步用 3 阶 ramp shader + world Y 渐变 + rim + 彩色阴影。
- **性能未测**：需要在 iPhone 12 / 中端安卓上测 FPS、draw calls、阴影开销。

## Next

1. 3 阶 ramp shader + AO/彩色阴影。
2. 中轴强化 + 连续拱廊/柱式。
3. 4 组情绪色盘（开心/平静/难过/焦虑）。
4. 天气状态（雨/雪/雾/雷/风）。
5. 90° 旋转、卡片导出、真机性能。

## Mood product layer

- **主界面**：左上日期 + 今天提问；底部中央 `记录此刻`；左下 `天气档案`；右上天气控制台。
- **记录 sheet**：天气选择 + 当前天气控制项 + 一句备注 + 标签 + 保存；底部上滑 420ms。
- **天气档案**：右侧 400px drawer；本地 `localStorage` 保存；点击记录回到那一天。
- **入场**：首屏先显示 start gate；用户点击 `进入天气台` 后才播放约 1.8s 的遮罩、岛体、相机和 HUD 动画；`?nointro` 跳过，减少动态模式下自动跳过。
- **天气过渡**：1.2s；打开 sheet/drawer 时场景 dim，不做全屏重载。
- **保存**：关闭 sheet + 轻 toast + 今日 CTA 更新。

## AI input (DeepSeek)

- AI 结果会按 intensity 写入当前天气滑杆（如 RAIN/WET、FOG/DENSITY、STORM/LIGHTNING），并显示 `→ WEATHER · 67%`。
- 不填写 Key 时使用本地关键词解析，文字不会离开浏览器。
- 填写 Key 后，当次文字和情绪会由浏览器直接发送给 DeepSeek；报告 AI 只发送聚合统计，不发送日记原文。
- 设置页与首次访问提示会说明 Key、数据流向和敏感信息边界；完整说明见 [PRIVACY.md](../PRIVACY.md)。

- 前端：`src/aiClient.js`；浏览器直连 DeepSeek `https://api.deepseek.com/chat/completions`。
- `AI ⚙` 中填写 DeepSeek API Key，选择 `deepseek-chat` / `deepseek-reasoner`，点击 `连接 DeepSeek`。
- Key 会加密后写入本机 localStorage，解密密钥保存在本机 IndexedDB；刷新和重新打开浏览器仍可用。
- Key 不进 URL、不进源码、不进 Git。
- 连接失败自动回退本地关键词解析。
- `server/interpret.mjs` 是遗留的可选本地代理，当前 UI 未接入；当前实际路径是浏览器直连 DeepSeek。

## Card export

- 今日记录在底部显示 `导出卡片`。
- 导出使用 `public/cards` 的全图卡图；卡图缺失时才回退到当前场景截图。
- 输出为 `1080 × 1560` PNG：上方 `1080 × 1440` 卡图（3:4），下方 `120px` 文字条。
- 默认导出签名句 / 参数行，不包含 AI 原文；不包含用户日记全文。
- 导出源不得使用缩略图，也不得从低质量图片放大。

## Fonts

- 当前只打包 `public/fonts/LXGWWenKaiTC-Subset.ttf`（约 68KB）；
- 子集包含固定诗句、160 个卡名用字和 ASCII 标点；
- `MaShanZheng-Regular.ttf` 已删除；
- 缺字时回退到 `"Kaiti SC"`, `"STKaiti"`, `serif`；
- 不要再把 12MB 全量 LXGW 或 5.6MB MaShan 加回来，除非导出开始渲染任意用户文字。

## Session AI key / PWA

- `AI ⚙` opens the DeepSeek setup drawer; only Key + Model are shown.
- Key is encrypted and stored in local storage, with the decryption key in IndexedDB.
- `public/manifest.webmanifest`, `public/sw.js`, `public/icon-192.png`, `public/icon-512.png`.
- Mobile: `天气` toggle opens the compact weather panel; record/archive/settings become full-width sheets.
- Secret protection: root `.gitignore`, `.gitleaks.toml`, `SECURITY.md`.

## DeepSeek direct mode

- Open `AI ⚙`, paste a DeepSeek API key, choose `deepseek-chat` or `deepseek-reasoner`, then `连接 DeepSeek`.
- The key is encrypted in local storage; the decryption key is kept in IndexedDB. Closing the tab does not remove it.
- The browser calls `https://api.deepseek.com/chat/completions` directly. DeepSeek responds with CORS headers for browser origins.
- Remote AI sends the current text and selected emotion; without a key, analysis stays local.
- If the key/network fails, the app automatically falls back to local parsing.
- No API base URL or proxy fields are shown in the UI.
- `server/interpret.mjs` is a legacy optional proxy and is not wired into the current UI.

## Scenes

- Scene registry: 云台 `cloud`, 树冠 `canopy`, 苔原 `tundra`, 海崖 `cliff`, 沙丘 `dune`.
- All five scenes are implemented and available in the observation dial.
- `src/scenes/canopy.js` builds the floating tree-canopy station: giant tree, suspended room, warm lantern, rain chain, waterfall, snow caps, cat, weather vane.
- Scene switching uses the small observation dial beside the title; it preserves weather and camera/rotation.
- 云台 and 树冠 are preloaded in the same Three.js scene; switching never navigates or reloads the page. The `?scene=` query is removed after switching.
- Mood entries now save `sceneId`; archive rows show the scene label. Old entries default to 云台.
- Canopy interactions: lantern, cat, rain chain. All eight weathers are global and supported in every scene.

## Canopy visual pass

- Tree scaled up, thicker trunk, extra branches, 4-layer crown, hanging vines, trunk moss.
- Room rebuilt with timber posts, deck planks, eave/gutter, framed windows, rain gauge, barometer, steps and a lowered warm light.
- Cat rebuilt with distinct body, head, ears, eyes, paws and a curved tube tail.
- Waterfall replaced with curved shader sheets, source stream, mist and foam; rain chain uses links, drops and a catch basin.
- Added clustered grass, flowers, ferns and mushrooms with wind sway.

## Canopy fixes: water, cat, birds, add

- Waterfall rebuilt with tapered curved sheets, vertical streak shader, a wet source lip, splash foam and mist; no regular zigzag.
- Cat moved to an outer perch; tail now hangs outward with a darker tube and coral tip, clear of the railing.
- Canopy now has 3 perched birds (tree/roof) and 3 gliding birds; storm hides flyers, rain lowers them, wind speeds them up.
- `+ ADD` remains cloud-only; in 树冠 it shows `树冠道具稍后开放` instead of silently doing nothing.
- Ground cover is clustered grass, flowers, ferns and mushrooms with wind sway.

## Canopy refinement 2

- Waterfall top lowered beneath a wet stone lip; tapered sheets meet the island rim; source stream, foam collar, splash and mist added.
- Cat moved to an outer perch with an outward tail and coral tip; no railing/wall intersection.
- Birds use closed CatmullRom flight paths, tangent orientation, banking and flapping; perched birds fold wings. Storm shelters flyers, rain lowers them, wind speeds them up.
- Tree/room detail pass: bark ridges, extra crown clusters, roof ribs, deck braces and stepping stones.
- `+ ADD` in canopy is visibly unavailable and clicks give `树冠道具稍后开放` instead of failing silently.

## Canopy flowers

- Ground flowers now have 5–6 separate low-poly petals around a gold center, a stem and two leaves.
- Petal size, count and colours vary slightly; flower heads sway with the same wind field as grass.

## Dune scene

- Fifth scene added as `dune`; enabled in the observation dial.
- Floating sandstone island with layered strata, low-poly dunes, wind ripples, sparse grass, rocks, oasis pool and snow caps.
- Wind observation tower with anemometer, copper ribs, gallery, warm windows; shade pavilion with lantern and rug; desert fox; sundial.
- All eight weathers: sand streaks in wind/storm, wet pool in rain, dune snow caps, warm tower light.
- Scene switching stays in the same page; dune picks up camera/weather; `+ ADD` is still cloud-only.

## Dune refinement

- Sand is now a radial heightfield clipped inside the island rim; three crescent ridges with height-based vertex colours, crest line and wind ripples.
- Tower: octagonal stone plinth, tapered shaft, copper ribs, segmented dome, windows, door, ladder, gallery and sand drift.
- Pavilion: sloped cloth roof, cushions, rug, lantern; camel and fox are separate low-poly companions.
- Added saguaro/barrel cacti, camel with saddle, desert grass, oasis and snow-covered terrain overlay.
- Dune supports 8 weathers and scene-specific interactions (lantern, fox, camel, cactus, tower).

## Dune enrichment

- Island radius expanded and camera reframed; new crescent dune at the back.
- Background sandstone arch, hoodoo, cairn, half-buried stones and footprints.
- Camp cluster: tent, bedroll, water jar, campfire with flame/smoke and warm light.
- Oasis life: lilies, reeds, two dragonflies; two desert birds (one perched, one gliding).
- Wind-only dust devil, sandfall and tumbleweeds; animated anemometer, wind vane, cloth and lantern.
- Camp tent/campfire/ruins/birds are clickable.

## Dune flyers

- Dragonflies use closed CatmullRom paths around the oasis with wing-beat, bank and height bob; they hide in rain.
- The gliding bird uses a closed path above the tower, tangent-facing orientation and bank; the perched bird folds its wings and bobs.

## Tundra scene

- Floating moss/rock island with low terrain, snow patches, stone rim and wind-carved mounds.
- Stone hut with warm window, chimney smoke and snow roof; weather mast with anemometer/vane; frozen pond with cracks and reeds.
- Musk ox with horns/shaggy fringe; snowy owl perched on mast and one glider; cotton grass, lichen stones and cairn.
- All eight weathers: snow overlay, wind streaks, cold rain, fog, storm; owl hides in storm.
- Scene is enabled in the observation dial; interactions: hut, mast, owl, musk ox, pond.

## Tundra detail pass

- Island radius expanded to 2.5; terrain resolution raised and vertex colour noise added.
- Lichen patches, gravel, 64 grass tufts, cotton grass, shrubs, snow patches and soft moss variation.
- Hut: stone courses, timber eave, framed door, steps, snow drift, woodpile, thicker roof.
- Mast: compact instrument cap, guy wires, windsock, anemometer, vane and ladder.
- Added Inuksuk, arctic hare, sled/supply crate; hare and windsock animate.

## Tundra flyers / motion

- Flying owl uses a non-circular altitude-varying path with tangent yaw, bank, pitch, and alternating flap/glide; storm hides it.
- Perched owl is fixed to the mast; only breathing, head turns and ear tufts move.
- Added snow buntings, musk-ox breath puffs, geothermal vent steam, eave wind chime, lichen/gravel, more grass and cotton grass.

## Tundra physics / polish pass

- Bunting yaw now uses the actual path tangent; flock lowered below the mast.
- Flying owl uses damped bank/pitch and a non-circular altitude-varying path; perched owl gets a real platform.
- Removed umbrella-like roof spokes; added eave ring; rebuilt Inuksuk from irregular stones.
- Added contact shadows for mast, hut, musk ox, hare and sled; grass roots sink; snow patches use soft radial texture.
- Added snow buntings, musk-ox breath, geothermal vent, wind chime; hare scaled up.

## Cliff scene

- Last scene added: floating sea cliff with layered rock base, moss/stone terrain, tide pool, coastal flowers and sea stack.
- Striped lighthouse with stone base, gallery, lantern, rotating beam, anemometer and keeper's cottage with warm window/smoke.
- Gulls: two perched/gliding; tangent-facing flight, wing flap, storm hide.
- All eight weathers; wind lines, snow terrain overlay, rain pool ripples.
- Scene enabled in the observation dial; interactions: lighthouse, cottage, gull, sea stack.

## Cliff sea / beach pass

- Large soft-edged sea disc under the cliff, shallow band, shoreline foam and animated wave rings.
- Beach crescent with dry/wet sand, shells, pebbles, driftwood and a tide line; removed wet-sand flowers.
- Sea life: two jumping dolphins, seven fish, sailboat and buoy; storm hides dolphins/fish.
- Camera frame adjusted to show meaningful sea area; lighthouse/cottage/sea stack retained.

## Cliff sea / fish fix

- Removed the textured radial sea edge that produced blue/green stippling; sea now uses a shader radial fade with no texture map.
- Added sand terraces under lighthouse/cottage, dry/wet beach bands, shells, pebbles and driftwood.
- Fish have body/head/dorsal/tail/fins and lighter surface colours; dolphins have body, rostrum, dorsal, flippers and forked tail, animated in jump arcs.
- Sea stays as a large soft-edged disc; sea life and boat/buoy animate with the water.

## Cliff tropical beach pass

- Entire island top is sand; removed moss/grass/flowers and all grass tufts.
- Added three low-poly palms and broadleaf tropical shrubs; sand terraces under lighthouse/cottage.
- Removed all fish and dolphins; added three sand crabs with burrows and sideways motion.
- Kept gulls, boat, buoy and the large shader sea; sea map no longer causes stippling.

## Tropical beach final pass

- Removed the protruding sand crescent and terraces; island top is uniformly sand with a wet-sand rim.
- Boat rebuilt with hull, bow, gunwale, seat, mast, boom, sail and shore rope; moved into open water.
- Palm fronds are now tapered leaf planes instead of cones; crabs enlarged; no fish/dolphins.
- No grass, moss or flowers on the beach.

## Cliff boat/crab polish

- Boat rebuilt from a shaped hull with interior, gunwale, seat, mast, triangular sail, oars and shore rope; it floats in open water.
- Crabs rebuilt with articulated two-part legs, claws, eyestalks, shell highlights and contact shadows; grounded at terrain height.
- No grass/moss/flowers; all island top sand; palms use tapered leaf planes.

## Scene visual consistency pass 1

- Normalized per-scene camera zooms: cloud 0.90, canopy 0.86, dune 0.88, tundra 0.86, cliff 0.84.
- `resetView()` now returns to the active scene's zoom instead of always 1.
- Intro now ends at the active scene zoom; `?nointro` initial camera also uses the scene zoom.
- Scene switching preserves the same camera angle/target and weather; no scene assets removed.

## Scene visual consistency pass 2

- Added per-scene exposure compensation (cloud 1.0, canopy 1.04, dune 1.0, tundra 1.02, cliff 1.04) applied to weather exposure.
- Scene switch now applies the new exposure immediately while preserving weather.
- No scene assets removed; all five scenes keep their full content.

## Scene consistency / weather evidence pass 3

- Camera zoom and reset/intro now use active-scene framing.
- Per-scene exposure compensation applied at switch and during weather transitions.
- Snow evidence extended: cliff palm crowns, dune cacti and camel back get snow accents; all scenes keep snow terrain/overlay.
- No scene content removed; changes are additive.

## Scene consistency pass 4

- Camera zoom/reset/intro now share active-scene framing.
- Added scene exposure compensation and immediate application on scene switch.
- Snow evidence extended to cliff palm crowns, dune cacti and camel back; no content removed.

## Scene consistency pass 5

- Added a subtle per-scene soft-light colour grade overlay; palettes remain distinct but sit in the same temperature range.
- Scene changes now update `body[data-scene]` for the grade and future scene-scoped UI.
- No scene content removed.

## Scene consistency pass 6 / mobile framing

- Added viewport-aware zoom: portrait phones get a 1.16x scene zoom boost, tablets 1.08x.
- Applied to scene switching, reset, intro end and initial no-intro load.
- Orientation resize re-applies the current scene zoom, without changing scene content.

## Scene material consistency

- Added a shared low-poly finish pass across all five scene roots: flat shading, roughness clamped to 0.78–0.94, metalness capped at 0.12.
- Shader and basic materials (sea, glass, snow, water) are left untouched.
- No scene content removed.

## Scene detail pass

- Cloud: added a brass weather vane on the main observatory.
- Tundra: added four snow-depth stakes along the mast path.
- Cliff: added a mooring post and seaweed at the wet rim.
- Additive only; no scene content removed.

## Surrounding biome environments

- Cloud station: three drifting low-poly cloud-sea layers and distant peaks.
- Canopy station: a distant forest canopy layer below the floating tree.
- Tundra station: rolling cold grassland hills and wind-swayed grass blades.
- Dune station: surrounding dune ridges, mesas and desert haze.
- Cliff keeps its existing sea; environments are additive, non-interactive and shadowless.

## Biome environment height correction

- All four non-cliff environments now use a continuous shader-backed surface disc (radius 7.5) with edge fade, close to the island base (-0.42 to -0.50) instead of a deep drop.
- Existing cloud clusters, forest trees, grass hills/blades, dune ridges/mesas are retained as detail above the surface.
- Cloud sea, forest canopy, grassland and desert now fill the bounded area; cliff sea remains the height reference.

## Removed surrounding biome layers

- Removed cloud-sea, forest, grassland and desert environment layers from cloud/canopy/tundra/dune.
- Deleted the unused environments module.
- Cliff keeps its existing sea; no other scene content was removed.

## Five-scene weather evidence audit

- Fixed dune cloud-shadow check from the non-existent `sunny` key to `classic`/`garden`/`wind`.
- Added a snow ground overlay to canopy (previously only tree snow caps).
- Verified evidence wiring: cloud puddles; canopy rain chain/waterfall; dune pool; tundra pond; cliff sea.
- Storm hides birds/crabs in canopy/tundra/dune/cliff; snow uses terrain/cap overlays; fog and wind remain global.

## Weather evidence pass 2

- Tundra frozen pond now gets rain ripples and a wetter surface during rain/storm.
- Canopy has a ground snow layer in addition to tree snow caps.
- Dune sunny/cloud-shadow branch now uses the real `classic` weather key.
- No scene content removed.

## Screenshot audit

- Desktop contact sheet: screenshots/audit/desktop_contact.png (five scenes).
- Mobile contact sheet: screenshots/audit/mobile_contact.png (cloud/canopy/dune/tundra/cliff at 390x844).
- Mobile audit found bottom utility buttons overlapping the record dock; added a stronger mobile rule and bumped the service-worker cache to v3.
- Dune mobile capture is blank in the audit sheet and needs a re-shot before calling mobile acceptance complete.

## Final screenshot audit

- Desktop contact sheet: screenshots/audit/desktop_contact.png (5/5 render).
- Mobile contact sheet: screenshots/audit/mobile_contact.png (5/5 render after re-shooting dune).
- Mobile record dock and utility buttons are separated via critical inline CSS and service-worker cache v3.
- Dune's earlier mobile blank was a headless capture race; a standalone re-capture renders normally.

## Time of day system

- Four phases: dawn (05:00–07:00), day (07:00–17:30), dusk (17:30–19:30), night (19:30–05:00).
- Default is AUTO using device local time; updates on the minute.
- Manual time is session-only and can be reset with AUTO.
- Time drives sun/moon/stars, key/hemi light, exposure and a subtle time-grade overlay.
- Records store `timeMinutes`, `timeMode` and `timePhase`; archive replay restores the recorded time.

## Time lighting fix

- Removed cumulative time multipliers that turned night scenes black.
- Time now derives key/hemi/exposure from the weather base each frame:
  key = weather key × time factor, etc.
- Night factors raised to key 0.68 / hemi 0.80 / exposure 0.86.
- Auto/manual time still supported.

## Authored time palettes

- Added 20 time looks (5 scenes × dawn/day/dusk/night): sky, fog, top/left/right face colours, grade and light factors.
- Time no longer tints the whole scene with one factor; key/fill/rim colours and hemisphere colours come from the active palette.
- Weather base key/hemi/exposure is recomputed each frame; time factors are applied once.
- Practical point lights are cached at base intensity and boosted at night.
- Time-grade CSS now reads a palette colour variable.

## Weather × time composition

- Added `TIME_SCRIPT` with strong dawn/day/dusk/night separation (sky, faces, fog, glow, light factors).
- Added `WEATHER_WASH` for all eight weathers: tint/darken/lighten/desaturate, without replacing the time phase.
- Background CSS now composes time sky + weather wash each frame.
- Rain/snow particle colours are tinted by time (night/dusk/dawn/day).
- Night face colours are lifted; key 0.80 / hemi 0.94 / exposure 1.0 / practical 1.55.
- No scene content removed.

## Art plaque mood card

- Export is now 1080×1620 front/back art plaques (2× internal render).
- Front: arched duotone scene plate, double frame, quote, emotion/intensity, tags, seal.
- Back: observation metadata, user note, weather reading, 3 weather evidence lines, tomorrow line, tags.
- `cardTheme` snapshot (bgTop/bgMid/bgBottom/glow/accent + time/weather/scene) is saved with the record; old records derive a fallback theme.
- Adds `cardEvidence`, `cardReading`, `tomorrowLineFor` helpers.
- No scene content removed.

## Single handwritten art plaque

- Export is now one 1080×1620 card (no back).
- Ma Shan Zheng was originally bundled for this layout; it is now removed.
- Current export uses the LXGW WenKai TC subset at `public/fonts/LXGWWenKaiTC-Subset.ttf`.
- Mood line and `今日签文` use the handwritten face; metadata uses PingFang/Noto Sans.
- Added a curated public-domain philosophical quote library keyed by emotion, with fixed attribution.
- Export waits for `document.fonts.load('400 78px "LXGW WenKai TC"')`.
- Card capture now temporarily applies the record's scene/weather/time and restores the page state afterwards.
- Old records fall back to a phase-derived time and do not show `—`.

## Single handwritten plaque: final layout

- One card only (1080×1620); back export removed.
- Title is the emotion word; body is the diary + a scene description; famous quote is the closing signature.
- Title/signature use LXGW WenKai TC; body uses Songti; metadata uses PingFang.
- Scene plate is filled with the recorded sky before the island is drawn, so the arch sides are not empty.
- Card capture temporarily applies the record's scene, weather and time with a print-exposure floor, then restores the live page.
- Record time is shown as `RECORD · PHASE · HH:MM`; no current-page fallback.

## Layered paper-cut plaque

- Card background is warm paper, not a dark gradient.
- Scene is clipped to an irregular paper-cut shape with a cream backing and soft shadow.
- A 3px gold edge plus 1px inner cream line follows the cutout.
- A small foreground paper motif crosses the cutout edge; a vertical right-hand title strip is added.
- The lower text area is a translucent vellum sheet with a wavy top edge; title/body/signature/meta all sit there.
- Export now syncs the record's scene/weather/time to the current observation selection before rendering.
- Card exposure is lifted and the scene plate has its own sky gradient, avoiding a black silhouette on a light card.
- Ma Shan has been removed; the current handwriting face is the LXGW WenKai TC subset.

## Big-scene plaque layout

- Removed the top masthead block; the paper-cut scene now starts at the top edge and occupies roughly the upper two-thirds.
- Brand/date/scene/time/weather are compressed into one small line at the top of the lower vellum panel.
- Text is anchored to the bottom third: emotion title, diary + scene description, quote/source, three-column metadata, tags, seal and footer.
- Scene camera is fitted for the large plate; no top header whitespace.
- Gold edge, paper backing, foreground motifs and vertical strip retained.
- Export syncs the current observation scene/weather/time into the record before rendering.

## Scene-first plaque pass

- Scene plate now occupies ~75% of the card (height ~1210); paper-cut motif is fully inside the canvas.
- Removed the grayscale scene filter; card uses a gentle brightness/contrast/saturation grade plus a soft-light warm wash.
- Text vellum is compressed to ~405px (about 25%) and anchored to the bottom; header is one small line.
- Title, body (diary + scene line), quote/source, metadata, tags/seal and footer are tightened with no large blank.
- Gold edge, paper backing, vertical strip and foreground paper motif retained.
- Export syncs the current observation selection into the record before rendering.

## Card consistency correction

- Card scene capture now copies the live renderer's canvas after temporarily applying the record scene/weather/time and canonical rotation; colour space is no longer lost through render-target readback.
- Removed the grayscale / brightness / soft-light card filters.
- Fixed the two diagonal divider lines that crossed the text; dividers are horizontal again.
- Removed scene/time/weather from the one-line header; they appear only in the metadata row.
- Text remains anchored in the bottom ~25% with sequential positions; no duplicate meta line.

## Verified live-frame card

- `captureSceneForCard` now only copies the current `renderer.domElement`; no scene/weather/time/lighting/camera mutation, no render target readback.
- Verified with a generated test card: the scene remains bright and keeps the live palette.
- Top duplicate line removed: only brand/date sit above the title; scene/time/weather appear once in the metadata row.
- Divider lines are horizontal; quote is limited to one line so it cannot collide with its source.
- Card scene is a cover crop of the live 16:9 frame into the 2:3 plaque, which is why the composition is enlarged/cropped even though the pixels/colours are from the live frame.

## Card text reflow

- Removed the brand/date line from the top of the vellum; it now appears only in the bottom footer with the date.
- Title starts at the top of the lower text sheet; body, quote/source, metadata, tags and footer follow in sequence.
- Footer now reads: `天气台 · 日期` left and `A WEATHER FOR A FEELING` right.
- The two separators are horizontal; no line crosses the quote.

## Paper-cut edge decorations

- Added a faint scene-specific background pattern inside the cutout.
- Added left/right paper-cut clusters plus a bottom foreground cluster; all use cream paper, gold edge and soft shadow.
- Motifs are scene-specific: cloud puffs, leaves, dune grass/cactus, snow/ice, wave curls.
- Decorations stay at the scene edges; they do not enter the text panel.
- Brand/date moved to the footer; text starts directly with the emotion title.

## Image-model decoration sample

- Generated black paper-cut silhouettes for cloud and canopy, selected `cloud-trail`, `cloud-scroll`, `canopy-leaf`, `canopy-vine`.
- Converted them to transparent cream/celadon paper cutouts with gold rims, then integrated at scene edges.
- Canopy body now avoids duplicating the scene line when the diary already contains it.
- Sample assets live in `public/decor/`.

## Decoration sample result

- Selected 4 AI silhouettes: cloud trail, cloud scroll, canopy leaf, canopy vine.
- Processed into transparent cream/celadon paper cutouts with gold rims and soft shadows.
- Cloud and canopy sample cards verified at 1080×1620.
- Other three scenes still use the earlier procedural ornaments until their AI samples are approved.

## Two-column plaque layout

- Text panel is now an editorial two-column block: mood/title/diary on the left, signature/source on the right, with a 1px gold spine.
- Bottom rail uses one metadata line (`scene · phase time · weather`), tags, a small seal and a single footer line.
- Cloud and canopy decorations reduced to three asymmetric groups each.
- `drawWrappedText` now prevents Chinese punctuation from starting a wrapped line.
- Fixed body duplication when the diary already overlaps the scene description.

## All five decoration sets

- Added AI paper-cut assets for dune (grass, rock), tundra (grass, ice crystal) and cliff (wave, seaweed, shell).
- All seven new assets were converted to transparent cream/sand/ice paper cutouts with gold rims.
- Dune, tundra and cliff now use three asymmetric decoration groups, matching the cloud/canopy composition language.
- Five scene sample cards verified at 1080×1620 with the two-column text layout.

## Gold texture pass

- Background pattern is now gold: a warm haze, gold gradient linework, and sparse gold flecks, drawn behind the island.
- Kept the vertical title strip.
- Reduced decoration to one emblem per scene, placed just left of the strip:
  cloud trail, canopy leaf, dune grass, tundra ice, cliff wave.
- Removed all side and bottom foreground ornaments.
- Tags moved into the left column under the diary; metadata stays on one line.

## Masked gold texture fix

- Gold texture now renders after the scene image and is masked with the scene alpha, so it only appears in the background, not on the island.
- Increased line width to 1.35px and opacity to 26–30%, added short foil strokes and gold flecks.
- Kept one emblem per scene and the vertical strip; tags remain in the left column.

## Memory library / 160 cards / reports

- `记忆库` has three tabs: 日记 / 卡册 / 报告.
- Multiple entries per day; each entry has an independent time, scene, weather, controls, note and tags.
- Backfill (`＋ 补记`) allows any past date, marked `补记`; future dates are blocked.
- The card set is exactly `5 scenes × 8 weathers × 4 phases = 160`. A record unlocks the matching card; repeated encounters increase `相遇次数` without creating duplicates.
- Card collection renders 160 tiles; uncollected cards remain as locked placeholders. Progress is shown as `n / 160`.
- Card numbers and names follow `../docs/card-deck-spec.md`: `NO. 001–160`, `场景 · 天气 · 时间`; `storm` is `暴风雨`, `day` is `日`.
- Card favorites are stored locally; card details list all related entries.
- Reports support week (Monday start), month and year; stats count both entries and covered days.
- `AI 总结` sends aggregated stats only (no diary text); without a key it falls back to a local template.
- Local usage events are stored under `weather-station.usage.v1`, shown in `AI ⚙ → 本地足迹`, and can be cleared.
- Card art: 160 full `1024 × 1365` WebP + 160 thumbnails `512 × 683` WebP under `public/cards/`; all 160 paths resolve. The card art carries its own number/name, and the UI text layer is intentionally kept, so duplicate text is expected.

## HUD contrast / scene modules

- HUD ink is derived from the effective sky luminance and uses `--hud-ink`, `--hud-muted`, `--hud-halo`, `--hud-scrim`.
- The nighttime HUD is warm cream over a localized scrim; daytime uses ink. The scene menu no longer overlaps the title/time.
- Non-cloud scenes expose `+ 布置 n/3`; opening it shows up to three glowing slots in the active scene.
- First batch modules: canopy `rain-chain`, dune `windmill`, tundra `geothermal`, cliff `dock`.
- Placement saves to `weather-station.scene-modules.v1`, restores after reload, pulses the camera, and shows a ring.
- Module options are disabled after placement; empty slots remain for later batches.
