# make build
FROM denoland/deno:2.9.8 AS build

WORKDIR /app
COPY . .

RUN deno install --allow-scripts

# configure variables and their default values
# VITE_TARGET_YEAR, VITE_DEFAULT_SERVER_URL and VITE_LOCK_SERVER_URL are the
# instance defaults, empty = use the defaults from src/lib/config.ts.
# They can be overridden on container start via TARGET_YEAR, DEFAULT_SERVER_URL
# and LOCK_SERVER_URL without rebuilding, see README.md
ARG VITE_COMMIT_HASH=unknown VITE_SHOW_PLACEHOLDER=false \
    VITE_TARGET_YEAR= VITE_DEFAULT_SERVER_URL= VITE_LOCK_SERVER_URL=
# allow overwriting them at build time
ENV VITE_COMMIT_HASH=$VITE_COMMIT_HASH VITE_SHOW_PLACEHOLDER=$VITE_SHOW_PLACEHOLDER \
    VITE_TARGET_YEAR=$VITE_TARGET_YEAR \
    VITE_DEFAULT_SERVER_URL=$VITE_DEFAULT_SERVER_URL \
    VITE_LOCK_SERVER_URL=$VITE_LOCK_SERVER_URL

RUN deno task build


# host
# stable branch, still receives patch releases
FROM nginx:1.30-alpine
# this image is used to serve the static files, without any nodejs dependency
# change default nginx config to serve our built files in SPA mode
COPY nginx.conf /etc/nginx/conf.d/default.conf
# writes config.js from environment variables on container start
# (strip CRs in case the file was checked out with Windows line endings)
COPY docker/40-jellyfin-rewind-config.sh /docker-entrypoint.d/
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-jellyfin-rewind-config.sh \
    && chmod +x /docker-entrypoint.d/40-jellyfin-rewind-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
# nginx defaults to port 80
