#!/usr/bin/env bash
# ============================================================
# 一键同步脚本：把当前分支同时推送到 GitHub(origin) 和 Gitee(gitee)
#
# 用法（在 Git Bash 里执行）：
#   bash tools_scripts/sync.sh                  # 仅推送；工作区必须干净
#   bash tools_scripts/sync.sh "提交说明"        # 先把全部改动提交，再推送两边
#
# 说明：
#   - 本机访问 GitHub 的 HTTPS 会被代理拦（502），脚本内已临时绕过代理直连；
#   - Gitee 走 SSH（~/.ssh/id_ed25519 已绑定 jasonzhong1996）；
#   - 单个远端失败会重试 3 次，不影响另一个远端继续推；
#   - 推送后逐个核对远端 main 与本地 HEAD 是否一致，有失败则以非 0 退出。
# ============================================================
set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT" || exit 1

REMOTES="origin gitee"
BRANCH="main"
RETRIES=3
MSG="${1:-}"

if ! git rev-parse --git-dir >/dev/null 2>&1; then
  echo "[x] 当前目录不是 Git 仓库：$ROOT"
  exit 1
fi

# ---------- 1. 有改动时按参数提交 ----------
if [ -n "$(git status --porcelain)" ]; then
  if [ -z "$MSG" ]; then
    echo "[!] 工作区有未提交的改动："
    git status --short | head -20
    echo
    echo "    请带提交说明运行：bash tools_scripts/sync.sh \"你的提交说明\""
    exit 2
  fi
  git add -A || exit 1
  git commit -m "$MSG" || exit 1
fi

LOCAL="$(git rev-parse HEAD)"
echo "本地 HEAD：${LOCAL:0:7}（分支 $BRANCH）"
echo

# ---------- 2. 逐个远端推送 + 重试 ----------
push_one() {
  local remote="$1" i=1 out rc
  while [ "$i" -le "$RETRIES" ]; do
    echo ">>> [$remote] 推送（第 $i/$RETRIES 次）..."
    out=$(GIT_TERMINAL_PROMPT=0 \
      GIT_SSH_COMMAND="ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15" \
      env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy -u ALL_PROXY -u all_proxy \
      timeout 90 git push "$remote" "$BRANCH" 2>&1)
    rc=$?
    if [ "$rc" -eq 0 ]; then
      echo "$out" | tail -3 | sed 's/^/    /'
      return 0
    fi
    echo "$out" | tail -2 | sed 's/^/    /'
    [ "$i" -lt "$RETRIES" ] && sleep 3
    i=$((i + 1))
  done
  return 1
}

remote_head() {
  local remote="$1"
  GIT_TERMINAL_PROMPT=0 \
  GIT_SSH_COMMAND="ssh -o BatchMode=yes -o ConnectTimeout=15" \
  env -u HTTPS_PROXY -u HTTP_PROXY -u https_proxy -u http_proxy -u ALL_PROXY -u all_proxy \
  timeout 40 git ls-remote "$remote" "refs/heads/$BRANCH" 2>/dev/null | awk 'NR==1{print $1}'
}

FAIL=0
for r in $REMOTES; do
  echo "===== $r ====="
  if push_one "$r"; then
    sha="$(remote_head "$r")"
    if [ "$sha" = "$LOCAL" ]; then
      echo "[ok] $r 已同步 -> ${LOCAL:0:7}"
    else
      echo "[!] $r 推送返回成功，但远端 HEAD=${sha:0:7} 与本地 ${LOCAL:0:7} 不一致"
      FAIL=1
    fi
  else
    echo "[x] $r 推送失败（已重试 $RETRIES 次）"
    FAIL=1
  fi
  echo
done

# ---------- 3. 汇总 ----------
echo "------------ 汇总 ------------"
echo "本地 HEAD：${LOCAL:0:7}"
if [ "$FAIL" -eq 0 ]; then
  echo "结果：GitHub 与 Gitee 均已同步。"
else
  echo "结果：有远端未同步。检查网络后重跑本脚本即可，已成功的远端会显示 up-to-date。"
fi
exit "$FAIL"
