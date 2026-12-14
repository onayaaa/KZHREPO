# Cloudflare Worker：定时触发站点重建

GitHub 自带的 Actions `schedule` 在整点高峰会延迟，负载高时排队任务还会被丢弃（本仓库原来经常变成 24 小时才跑一次）。这里用一个免费的 Cloudflare Worker Cron Trigger，到点调用 GitHub API `workflow_dispatch`，触发 `.github/workflows/pages.yml`（从 Google 表格重建 + 部署到 Vercel）。

- 触发时间：**UTC 04:00 / 16:00 = 北京 12:00 / 24:00**（Cloudflare Cron 也是 UTC）。
- 仓库：`onayaaa/KZHREPO`，workflow：`pages.yml`，分支：`main`。
- GitHub 的 `schedule` 已从 workflow 移除，只保留 `push` 和 `workflow_dispatch`，避免和外部定时重复/并发取消。

## 1. 准备 token

GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token：

- Repository access：Only select repositories → `onayaaa/KZHREPO`
- Permissions：**Actions → Read and write**（Metadata 会自动带上只读）
- 设置过期时间（如 90 天 / 1 年）

复制 token，下面作为 Worker 的 Secret `GITHUB_TOKEN`。

## 2. 部署 Worker（二选一）

### 方式 A：Cloudflare 网页控制台（不用装东西）

1. 登录 <https://dash.cloudflare.com/> → Workers & Pages → Create → Create Worker。
2. 名字填 `kzh-cron` → Deploy（先用默认代码）。
3. Edit code → 把 [`worker.mjs`](worker.mjs) 全部内容粘进去 → Deploy。
4. Settings → Variables and Secrets → Add：
   - Type `Secret`，Name `GITHUB_TOKEN`，Value 填上面的 token。
   - （可选）Type `Secret`，Name `CRON_KEY`，Value 随便一串随机字符，用于手动测试触发。
5. Settings → Triggers → Cron Triggers → Add Cron Trigger：`0 4,16 * * *`（UTC）。
6. 部署完成后，可在 Settings → Triggers 里查看/修改这两个触发时间。

### 方式 B：wrangler CLI

在本目录执行：

```powershell
npx wrangler login
npx wrangler secret put GITHUB_TOKEN   # 粘贴 token
npx wrangler secret put CRON_KEY       # 可选，测试用
npx wrangler deploy                    # 读取 wrangler.toml（已含 cron）
```

## 3. 测试

- 设置了 `CRON_KEY` 时，直接手动触发一次：

  ```powershell
  curl.exe -H "x-cron-key: <CRON_KEY>" https://kzh-cron.<你的子域>.workers.dev/run
  # 成功返回 dispatched
  ```

- 或去 GitHub 仓库 Actions 页面看是否出现一条 `workflow_dispatch` 的运行且构建成功。
- 云控制台 Workers → `kzh-cron` → Logs / Cron 可以查看每次触发的日志（失败会打印 GitHub 返回的状态码和响应体）。
- 本地调试：`npx wrangler dev --test-scheduled`，然后访问 `http://127.0.0.1:8787/__scheduled?cron=0+4%2C16+*+*+*`；或 `curl -H "x-cron-key: ..." http://127.0.0.1:8787/run`。

## 说明

- Worker 只发一个 `POST https://api.github.com/repos/onayaaa/KZHREPO/actions/workflows/pages.yml/dispatches`，body `{"ref":"main"}`；成功时 GitHub 返回 `204`。
- 需要填写 `sheet_url` 时可把 body 改成 `{"ref":"main","inputs":{"sheet_url":"..."}}`，一般不用。
- 免费计划足够；Cron Trigger 免费，每次触发只算一个请求。
- `compatibility_date` 可保持默认；改 `wrangler.toml` 里的 cron 即可调整时间（UTC）。
