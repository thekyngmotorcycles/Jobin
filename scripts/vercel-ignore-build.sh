#!/bin/sh
# Vercel: exit 0 skips; exit 1 builds. Uncertain history must build.
if [ "$VERCEL_ENV" != "preview" ]; 
then exit 1; 
fi; 
case "$VERCEL_GIT_COMMIT_REF" in development|test/web-device-viewer) ;; 
*) exit 1 ;; 
esac; 
previous="$VERCEL_GIT_PREVIOUS_SHA"; 
current="$VERCEL_GIT_COMMIT_SHA"; 
if [ -z "$previous" ] || [ -z "$current" ] || [ "$previous" = "$current" ]; 
then exit 1; 
fi; 
git merge-base --is-ancestor "$previous" "$current" || exit 1; 
git diff --quiet --no-ext-diff --no-renames "$previous" "$current" -- . ':(exclude)AGENTS.md' ':(exclude)README.md' ':(exclude)DESIGN_RULES.md' ':(exclude,glob)docs/**/*.md' ':(exclude,glob)tests/**/*.test.ts' || exit 1; 
exit 0
