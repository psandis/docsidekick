#!/bin/sh
# Linux: sh start.sh
exec sh "$(dirname "$0")/start.command" "$@"
