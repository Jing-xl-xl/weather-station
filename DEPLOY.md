# GitHub Pages 部署

## 目录假设

仓库根目录包含：

```txt
prototype/
.github/workflows/deploy.yml
```

如果你的仓库根目录直接就是 `prototype/` 的内容，请把工作流里的 `working-directory` 和 `cache-dependency-path` 改为 `.` 和 `package-lock.json`。

## GitHub Actions

1. 推送仓库到 GitHub。
2. 仓库 Settings → Pages。
3. Source 选择 **GitHub Actions**。
4. 推送 `main`，等待 Actions 完成。
5. 打开：

```txt
https://用户名.github.io/仓库名/
```

Vite 会通过 `GITHUB_REPOSITORY` 自动设置 base。

## 自定义域名

如果使用自定义域名：

- 配置 CNAME；
- `PAGES_BASE=/`；
- 重新构建；
- 注意 origin 会变化，旧数据需要导出/导入。

## 卡图资源

- 网页卡图位于 `prototype/public/cards/`；
- 全图 160 张，`1024 × 1365` WebP；
- 缩略图 160 张，`512 × 683` WebP；
- 当前资源总量约 109MB；
- 母版在 `cards/final/`，不直接进入网页；
- 卡图编号、名称、导出与画质规范见 `docs/card-deck-spec.md`。

部署前检查：

```txt
160 张全图
160 张缩略图
160 个唯一哈希
无缺失路径
```

## 字体

- 只打包 `prototype/public/fonts/LXGWWenKaiTC-Subset.ttf`，约 68KB；
- 子集包含固定诗句、160 个卡名用字和 ASCII 标点；
- `MaShanZheng-Regular.ttf` 已删除，不再部署 5.6MB 未使用字体；
- 不再部署 12MB 全量 LXGW，除非导出开始渲染任意用户文字。

## 卡图缓存

`public/sw.js` 当前缓存版本为 `weather-station-v15`。
只要发生以下变化，就必须升级缓存版本：

- 替换卡图；
- 修改编号或名称；
- 修改缩略图；
- 重新导出同名 WebP。

当前策略：

```txt
app shell：构建时生成 precache-manifest.json，SW install 预缓存
页面导航：network-first，离线回退 / 或 index.html
缩略图：独立 weather-station-thumbs-v1，160 张，空闲预热
全图：独立 weather-station-art-v1，network-first，最多 80 张
完整离线：weather-station-full-v1，用户手动下载 160 张
其他静态资源：cache-first
```

- 缩略图可长期缓存；
- 全图不预缓存；
- 不要把 92.3MB 全图全部放入 Cache Storage；
- 离线未缓存全图时不静默导出低清签牌；
- 设置页提供“下载完整卡册”，约 92.3MB，支持暂停和清理；
- 卡图更新后升级 `CACHE` 和 `weather-station-thumbs-v1`。

## 数据与 Key

- 用户数据存浏览器 IndexedDB / localStorage；
- DeepSeek Key 是加密后写入 localStorage，解密密钥保存在本机 IndexedDB；
- 不进入 GitHub；
- DeepSeek 请求会发送 Key 和文字给 DeepSeek；
- 恢复页 `/recover.html` 只清缓存，不清数据。

## 验证

- 页面 200；
- 子路径资源无 404；
- manifest / sw / icon 200；
- PWA 可安装；
- 手机可添加到主屏幕；
- macOS Safari 26.6.2 已验证 Service Worker v15、v13 清理、thumbs-v1/art-v1 分区、离线卡图、80 张全图上限；
- CI 在 build 前执行 `npm run test:cards`，校验 160 条目录和 320 个 WebP；
- 自动化回归：`npm run test:sw`（需要 Safari 允许远程自动化）；
- iPhone / iPad 真机仍待验证；
- 刷新后本地数据还在；
- 首次在线加载后断网重载可用（Chrome 已验证）；
- 完整离线卡册 160 张下载和离线回退已验证（Chrome）；
- iOS / iPad 真机仍待验证。
