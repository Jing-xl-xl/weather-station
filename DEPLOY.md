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

## 数据与 Key

- 用户数据存浏览器 IndexedDB / localStorage；
- DeepSeek Key 加密保存在本机 IndexedDB；
- 不进入 GitHub；
- DeepSeek 请求会发送 Key 和文字给 DeepSeek；
- 恢复页 `/recover.html` 只清缓存，不清数据。

## 验证

- 页面 200；
- 子路径资源无 404；
- manifest / sw / icon 200；
- PWA 可安装；
- 手机可添加到主屏幕；
- 刷新后本地数据还在。
