#!/usr/bin/env bash
set -eo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "$(readlink -f "${BASH_SOURCE[0]:-$0}")")" && pwd)"
# shellcheck source=./common-paths.sh
source "$SCRIPT_DIR/common-paths.sh"

REPO_DIR="$FLUIDD_CONFIG_DIR"
get_local_ver() {
    git -C "$REPO_DIR" describe --tags --always 2>/dev/null || echo "?"
}

get_remote_ver() {
    git -C "$REPO_DIR" ls-remote --tags --refs --sort=-v:refname origin 2>/dev/null \
        | head -n1 \
        | sed -E 's/.*refs\/tags\///'
}

case "${1:-}" in
    -i)
        LOCAL_VER="$(get_local_ver)"
        REMOTE_VER="$(get_remote_ver || true)"
        [[ -z "$REMOTE_VER" ]] && REMOTE_VER="$LOCAL_VER"
        printf '{"version":"%s","remote_version":"%s"}\n' "$LOCAL_VER" "$REMOTE_VER"
        ;;
    -u)
        git -C "$REPO_DIR" fetch --tags --prune origin
        LATEST_TAG="$(get_remote_ver)"
        if [[ -n "$LATEST_TAG" ]]; then
            git -C "$REPO_DIR" checkout -q "$LATEST_TAG"
        else
            git -C "$REPO_DIR" pull --ff-only
        fi
        ;;
    *)
        exit 1
        ;;
esac
