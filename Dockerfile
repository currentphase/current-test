FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN npm run setup && mkdir /runtime && cp LICENSE /runtime/ && \
    for dir in */; do \
      test -f "$dir/package-lock.json" || continue; \
      npm --prefix "$dir" ci --omit=dev --offline --no-audit && \
      mkdir "/runtime/$dir" && cp -R "$dir"dist "$dir"package.json "/runtime/$dir" || exit 1; \
      if [ -d "$dir/node_modules" ]; then cp -R "$dir"node_modules "/runtime/$dir" || exit 1; fi; \
      if [ -f "$dir/assets/Onest-OFL.txt" ]; then cp "$dir/assets/Onest-OFL.txt" "/runtime/$dir" || exit 1; fi; \
    done

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /runtime/ ./
RUN mkdir -m 700 /data && chown node:node /data
ENV CP_DATA_DIR=/data CP_CONTAINER=1 NODE_ENV=production
USER node
EXPOSE 3080
CMD ["node", "mcp-server/dist/http.js"]
