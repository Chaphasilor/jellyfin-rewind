# make build
FROM denoland/deno:2.9.8 AS build

WORKDIR /app
COPY . .

RUN deno install --allow-scripts

# configure variables and their default values
ARG VITE_COMMIT_HASH=unknown VITE_TARGET_YEAR=2026 VITE_SHOW_PLACEHOLDER=false
# allow overwriting them at build time
ENV VITE_COMMIT_HASH=$VITE_COMMIT_HASH VITE_TARGET_YEAR=$VITE_TARGET_YEAR VITE_SHOW_PLACEHOLDER=$VITE_SHOW_PLACEHOLDER

RUN deno task build


# host
# stable branch, still receives patch releases
FROM nginx:1.30-alpine
# this image is used to serve the static files, without any nodejs dependency
# change default nginx config to serve our built files in SPA mode
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# nginx defaults to port 80
