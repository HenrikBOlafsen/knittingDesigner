FROM node:24-bookworm

# Pre-create the Claude Code config directory owned by "node" *before*
# switching users. Docker initializes a freshly-created named volume by
# copying in whatever already exists at that path in the image — including
# ownership — so this is what makes the .claude volume in devcontainer.json
# come up writable by the non-root user instead of defaulting to root.
RUN mkdir -p /home/node/.claude && chown -R node:node /home/node/.claude

# The official node images ship a non-root "node" user (uid 1000). Using it
# (rather than root) is what lets Claude Code run with
# --dangerously-skip-permissions inside this container — the CLI refuses
# to do that as root.
USER node