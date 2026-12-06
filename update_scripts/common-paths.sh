#!/usr/bin/env bash
set -eo pipefail

SOURCE_PATH="${BASH_SOURCE[0]:-$0}"
REAL_PATH="$(readlink -f "$SOURCE_PATH" 2>/dev/null || printf '%s' "$SOURCE_PATH")"
SCRIPT_DIR="$(cd -- "$(dirname -- "$REAL_PATH")" && pwd)"
DEFAULT_REPO_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
USER_HOME="${HOME:-$(getent passwd "$(id -un)" | cut -d: -f6)}"
FLUIDD_DIR="${FLUIDD_DIR:-$USER_HOME/fluidd}"
set -u

MARLINRAKER_DIR="${MARLINRAKER_DIR:-$DEFAULT_REPO_DIR}"
CROWSNEST_DIR="${CROWSNEST_DIR:-$USER_HOME/crowsnest}"
FLUIDD_CONFIG_DIR="${FLUIDD_CONFIG_DIR:-$USER_HOME/fluidd-config}"
SERVICE_NAME="${MARLINRAKER_SERVICE:-marlinraker}"
FLUIDD_DIR="${FLUIDD_DIR:-$USER_HOME/fluidd}"
