FROM node:24-trixie-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY handpick-talent/package.json handpick-talent/
COPY handpick-admin/package.json handpick-admin/
# Skip the large GPU files onnxruntime-node downloads on Linux. We only use the CPU.
RUN ONNXRUNTIME_NODE_INSTALL=skip npm ci
COPY . .
RUN npm run build && npm run setup:speech && npm prune --omit=dev

FROM node:24-trixie-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium python3 python3-venv fonts-liberation fonts-noto-core \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt ./
RUN python3 -m venv .venv && .venv/bin/pip install --no-cache-dir -r requirements.txt
COPY --from=build /app ./
RUN mkdir -p data && chown node:node data
USER node
ENV NODE_ENV=production DEMO=false HOST=0.0.0.0 PORT=4080 CHROME_PATH=/usr/bin/chromium CHROME_NO_SANDBOX=true
VOLUME /app/data
EXPOSE 4080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:4080/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "server.js"]
