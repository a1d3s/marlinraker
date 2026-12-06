#!/usr/bin/env bash
set -eo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "$(readlink -f "${BASH_SOURCE[0]:-$0}")")" && pwd)"
# shellcheck source=./common-paths.sh
source "$SCRIPT_DIR/common-paths.sh"

REPO_DIR="$MARLINRAKER_DIR"

get_local_ver() {
    git -C "$REPO_DIR" describe --tags --always 2>/dev/null || echo "?"
}

get_remote_ver() {
    local tag
    tag="$(git -C "$REPO_DIR" ls-remote --tags --refs --sort=-v:refname origin 2>/dev/null | head -n1 | sed -E 's/.*refs\/tags\///')"
    if [[ -n "$tag" ]]; then
        printf '%s' "$tag"
        return 0
    fi
    local branch
    branch="$(git -C "$REPO_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "main")"
    git -C "$REPO_DIR" ls-remote --heads origin "$branch" 2>/dev/null | awk '{print substr($1,1,7)}'
}

case "${1:-}" in
    -i)
        LOCAL_VER="$(get_local_ver)"
        REMOTE_VER="$(get_remote_ver || true)"
        [[ -z "$REMOTE_VER" ]] && REMOTE_VER="$LOCAL_VER"
        printf '{"version":"%s","remote_version":"%s"}\n' "$LOCAL_VER" "$REMOTE_VER"
        ;;
    -u)
        cd "$REPO_DIR"
        git pull --ff-only
        if [[ -f package-lock.json ]]; then
            npm ci
        else
            npm install
        fi
        npm run build

        if command -v systemd-run >/dev/null 2>&1; then
            systemd-run --user --on-active=2s --unit=marlinraker-self-restart sudo -n systemctl restart "$SERVICE_NAME" >/dev/null 2>&1 || \
            nohup bash -c "sleep 2 && sudo -n systemctl restart '$SERVICE_NAME'" >/dev/null 2>&1 &
        else
            nohup bash -c "sleep 2 && sudo -n systemctl restart '$SERVICE_NAME'" >/dev/null 2>&1 &
        fi
        ;;
    *)
        exit 1
        ;;
esac
