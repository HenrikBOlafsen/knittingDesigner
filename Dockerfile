# Base image for local development (via .devcontainer) and CI.
# Not used to serve the app in production — GitHub Pages hosts the static
# `dist/` output from `npm run build` directly, no server/container needed there.

FROM node:20-bookworm

# The official node images ship a non-root "node" user (uid 1000). Using it
# (rather than root) is what lets Claude Code run with
# --dangerously-skip-permissions inside this container — the CLI refuses
# to do that as root.
USER node
