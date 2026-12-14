/**
 * Cloudflare Workers Cron Trigger → GitHub Actions workflow_dispatch.
 *
 * GitHub 自带 schedule 在整点高峰容易延迟/丢任务，所以改由本 Worker 定时调用
 * GitHub API 触发仓库的 .github/workflows/pages.yml（build + deploy）。
 *
 * 必需 Secret：GITHUB_TOKEN
 *   fine-grained PAT，仅本仓库，权限 Actions: Read and write。
 * 可选 Secret：CRON_KEY
 *   设置后可用 `curl -H "x-cron-key: <值>" https://<worker>.workers.dev/run` 手动触发。
 *
 * Cron（UTC）：0 4,16 * * *  = 北京 12:00 / 24:00。
 */
const OWNER = "onayaaa";
const REPO = "KZHREPO";
const WORKFLOW = "pages.yml";
const REF = "main";

async function dispatch(env) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN secret is missing");
  const url =
    "https://api.github.com/repos/" +
    OWNER +
    "/" +
    REPO +
    "/actions/workflows/" +
    WORKFLOW +
    "/dispatches";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.GITHUB_TOKEN,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "kzh-cron-worker",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ ref: REF }),
  });
  if (res.status !== 204) {
    const body = await res.text();
    throw new Error("GitHub dispatch failed: " + res.status + " " + body.slice(0, 300));
  }
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      dispatch(env).catch(function (err) {
        console.error("scheduled dispatch error:", err.message);
        throw err;
      })
    );
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/run") {
      if (!env.CRON_KEY || request.headers.get("x-cron-key") !== env.CRON_KEY) {
        return new Response("forbidden\n", { status: 403 });
      }
      try {
        await dispatch(env);
        return new Response("dispatched\n", { status: 200 });
      } catch (err) {
        return new Response(String(err.message || err) + "\n", { status: 502 });
      }
    }
    return new Response("kzh-cron worker\n", {
      status: 200,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
