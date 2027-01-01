# Metaxy POSIX Bash/Zsh environment initializer (zero CWD mutation).
# Source from ~/.bashrc or ~/.zshrc:
#   export METAXY_ROOT="/path/to/metaxy"
#   # Optional on dedicated farm hosts: export MXY_AUTO_ACTIVATE=1
#   # Optional for CWD-scoped activation: export MXY_AUTO_ACTIVATE=cwd
#   . "$PROJECTS_ROOT/config/init.sh"

_mxy_prepend_path() {
    _mxy_dir="$1"
    [ -n "$_mxy_dir" ] && [ -d "$_mxy_dir" ] || return 0
    case ":${PATH:-}:" in
        *":${_mxy_dir}:"*) ;;
        *) PATH="${_mxy_dir}${PATH:+:${PATH}}" ;;
    esac
}

mxy_activate() {
    _mxy_act="${PROJECTS_ROOT:-}/.venv/bin/activate"
    if [ ! -f "$_mxy_act" ]; then
        printf 'mxy_activate: missing %s (run make install-env)\n' "$_mxy_act" >&2
        unset _mxy_act
        return 1
    fi
    # shellcheck disable=SC1090
    . "$_mxy_act"
    case ":${PATH:-}:" in
        *":${PROJECTS_ROOT}/.venv/bin/metaxy:"*) ;;
        *)
            if [ -d "${PROJECTS_ROOT}/.venv/bin/metaxy" ]; then
                PATH="${PROJECTS_ROOT}/.venv/bin/metaxy${PATH:+:${PATH}}"
                export PATH
            fi
            ;;
    esac
    unset _mxy_act
}

_mxy_script_path=""
if [ -n "${BASH_VERSION:-}" ]; then
    # shellcheck disable=SC3028
    _mxy_script_path="${BASH_SOURCE[0]:-}"
elif [ -n "${ZSH_VERSION:-}" ]; then
    # shellcheck disable=SC2296
    eval '_mxy_script_path="${(%):-%x}"'
fi

if [ -n "${METAXY_ROOT:-}" ]; then
    _mxy_root="${METAXY_ROOT%/}"
    if [ -d "$_mxy_root/core" ]; then
        PROJECTS_ROOT="$_mxy_root"
    elif [ -d "$_mxy_root/projects/core" ]; then
        PROJECTS_ROOT="$_mxy_root/projects"
    elif [ -d "$_mxy_root/src/projects/core" ]; then
        PROJECTS_ROOT="$_mxy_root/src/projects"
    elif [ -d "$_mxy_root/workspace/src/projects/core" ]; then
        PROJECTS_ROOT="$_mxy_root/workspace/src/projects"
    elif [ -d "$_mxy_root/workspace/src/projects" ]; then
        PROJECTS_ROOT="$_mxy_root/workspace/src/projects"
    else
        PROJECTS_ROOT="$_mxy_root"
    fi
elif [ -n "${PROJECTS_ROOT:-}" ]; then
    PROJECTS_ROOT="${PROJECTS_ROOT%/}"
    METAXY_ROOT="$PROJECTS_ROOT"
elif [ -n "${METACLAW_WORKSPACE_ROOT:-}" ]; then
    PROJECTS_ROOT="${METACLAW_WORKSPACE_ROOT%/}"
    METAXY_ROOT="$PROJECTS_ROOT"
elif [ -n "$_mxy_script_path" ]; then
    _mxy_cfg_dir="${_mxy_script_path%/*}"
    if [ "$_mxy_cfg_dir" = "$_mxy_script_path" ]; then
        _mxy_cfg_dir="."
    fi
    _mxy_proj_guess="${_mxy_cfg_dir%/*}"
    if [ "$_mxy_proj_guess" = "$_mxy_cfg_dir" ] || [ -z "$_mxy_proj_guess" ]; then
        _mxy_proj_guess="."
    fi
    PROJECTS_ROOT="$_mxy_proj_guess"
    METAXY_ROOT="$PROJECTS_ROOT"
fi

if [ -n "${METAXY_ROOT:-}" ]; then
    export METAXY_ROOT
    # Temporary deprecated alias retained for legacy overlay/tooling callers.
    METACLAW_PARENT="$METAXY_ROOT"
    export METACLAW_PARENT
fi

if [ -n "${PROJECTS_ROOT:-}" ]; then
    export PROJECTS_ROOT
    METACLAW_WORKSPACE_ROOT="$PROJECTS_ROOT"
    export METACLAW_WORKSPACE_ROOT

    _mxy_venv="$PROJECTS_ROOT/.venv"
    _mxy_should_activate=0
    case "${MXY_AUTO_ACTIVATE:-0}" in
        1|true|yes|on)
            _mxy_should_activate=1
            ;;
        cwd)
            case "${PWD:-}" in
                "$PROJECTS_ROOT"|"$PROJECTS_ROOT"/*)
                    _mxy_should_activate=1
                    ;;
            esac
            ;;
    esac

    _mxy_prepend_path "$PROJECTS_ROOT/bin"
    if [ "$_mxy_should_activate" -eq 1 ]; then
        _mxy_prepend_path "$_mxy_venv/bin"
        case "$-" in
            *i*)
                if [ -f "$_mxy_venv/bin/activate" ] && [ "${VIRTUAL_ENV:-}" != "$_mxy_venv" ]; then
                    # shellcheck disable=SC1091
                    . "$_mxy_venv/bin/activate"
                fi
                ;;
        esac
    fi
    _mxy_prepend_path "$_mxy_venv/bin/metaxy"
    export PATH
fi

unset _mxy_dir _mxy_script_path _mxy_root _mxy_cfg_dir _mxy_proj_guess _mxy_venv _mxy_should_activate
unset -f _mxy_prepend_path
