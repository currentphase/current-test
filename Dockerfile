FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN npm run setup && mkdir /data && chown node:node /data
ENV CP_DATA_DIR=/data
USER node
CMD ["node", "mcp-server/dist/stdio.js"]
