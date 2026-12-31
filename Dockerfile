FROM alpine:3.22 AS assets
WORKDIR /app
COPY site/ ./
# Keep all module imports and the terrain worker on one release, even behind a cache.
RUN set -eu; \
    version="$(sha256sum *.js *.css *.woff2 | sha256sum | cut -c1-16)"; \
    mkdir "render-$version"; \
    mv *.js *.css *.woff2 "render-$version/"; \
    sed -i "s|[.]/game.js|./render-$version/game.js|;s|[.]/style.css|./render-$version/style.css|" index.html

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=assets /app/ /usr/share/nginx/html/
USER 101
EXPOSE 8080
