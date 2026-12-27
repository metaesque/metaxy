#!/bin/sh
# POSIX / bash / zsh shell bootstrap for MetaClaw workspace root and PATH shims.
# Source from ~/.zshrc, ~/.bashrc, or interactive shells:
#   . /path/to/projects/config/shell/metaxy_env.sh

_wmc_resolve_root() {
    if [ -n "${METACLAW_WORKSPACE_ROOT:-}" ] && [ -d "${METACLAW_WORKSPACE_ROOT}" ]; then
        (CDPATH= cd -- "${METACLAW_WORKSPACE_ROOT}" && pwd -P)
        return 0
    fi
    _wmc_src=""
    if [ -n "${BASH_VERSION:-}" ]; then
        eval '_wmc_src="${BASH_SOURCE[0]}"'
    elif [ -n "${ZSH_VERSION:-}" ]; then
        eval '_wmc_src="${(%):-%x}"'
    fi
    if [ -z "${_wmc_src}" ]; then
        _wmc_src="$0"
    fi
    _wmc_dir=$(dirname -- "${_wmc_src}" 2>/dev/null || echo ".")
    if [ -d "${_wmc_dir}/../.." ]; then
        (CDPATH= cd -- "${_wmc_dir}/../.." && pwd -P)
        return 0
    fi
    pwd -P
}

_wmc_prepend_path() {
    _wmc_entry="$1"
    if [ -z "${_wmc_entry}" ] || [ ! -d "${_wmc_entry}" ]; then
        return 0
    fi
    case ":${PATH:-}:" in
        *":${_wmc_entry}:"*) ;;
        *)
            if [ -n "${PATH:-}" ]; then
                PATH="${_wmc_entry}:${PATH}"
            else
                PATH="${_wmc_entry}"
            fi
            ;;
    esac
}

METACLAW_WORKSPACE_ROOT=$(_wmc_resolve_root)
export METACLAW_WORKSPACE_ROOT

_wmc_prepend_path "${METACLAW_WORKSPACE_ROOT}/bin"

if [ -n "${VIRTUAL_ENV:-}" ] && [ -d "${VIRTUAL_ENV}/bin" ]; then
    _wmc_prepend_path "${VIRTUAL_ENV}/bin"
    _wmc_prepend_path "${VIRTUAL_ENV}/bin/metaxy"
elif [ -d "${METACLAW_WORKSPACE_ROOT}/.venv/bin" ]; then
    _wmc_prepend_path "${METACLAW_WORKSPACE_ROOT}/.venv/bin"
    _wmc_prepend_path "${METACLAW_WORKSPACE_ROOT}/.venv/bin/metaxy"
fi

export PATH
unset -f _wmc_resolve_root _wmc_prepend_path 2>/dev/null || true
unset _wmc_src _wmc_dir _wmc_entry
