#!/usr/bin/env bash
set -eo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "$(readlink -f "${BASH_SOURCE[0]:-$0}")")" && pwd)"
# shellcheck source=./common-paths.sh
source "$SCRIPT_DIR/common-paths.sh"

REPO_DIR="$FLUIDD_DIR"
RELEASE_INFO="$FLUIDD_DIR/release_info.json"

read_meta() {
    node -e '
        const fs = require("fs");
        const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        console.log(`${data.project_owner ?? "fluidd-core"}|${data.project_name ?? "fluidd"}|${data.version ?? "?"}`);
    ' "$RELEASE_INFO"
}

get_remote_version() {
    local owner="$1"
    local repo="$2"
    curl -fsSL "https://api.github.com/repos/${owner}/${repo}/releases/latest" \
        | grep -m1 '"tag_name":' \
        | sed -E 's/.*"([^"]+)".*/\1/'
}

case "${1:-}" in
    -i)
        if [[ -f "$RELEASE_INFO" ]]; then
            IFS='|' read -r OWNER REPO LOCAL_VER < <(read_meta)
        else
            OWNER="fluidd-core"
            REPO="fluidd"
            LOCAL_VER="?"
        fi
        REMOTE_VER="$(get_remote_version "$OWNER" "$REPO" || echo "?")"
        printf '{"version":"%s","remote_version":"%s"}\n' "$LOCAL_VER" "$REMOTE_VER"
        ;;
    -u)
        if [[ -f "$RELEASE_INFO" ]]; then
            IFS='|' read -r OWNER REPO _ < <(read_meta)
        else
            OWNER="fluidd-core"
            REPO="fluidd"
        fi
        REMOTE_VER="$(get_remote_version "$OWNER" "$REPO")"
        mkdir -p "$FLUIDD_DIR"
        curl -fsSL "https://github.com/${OWNER}/${REPO}/releases/latest/download/fluidd.zip" -o /tmp/fluidd.zip
        unzip -oq /tmp/fluidd.zip -d "$FLUIDD_DIR"
        rm -f /tmp/fluidd.zip
        printf '{"project_name":"%s","project_owner":"%s","version":"%s"}\n' "$REPO" "$OWNER" "$REMOTE_VER" > "$RELEASE_INFO"
        ;;
    *)
        exit 1
        ;;
esac
