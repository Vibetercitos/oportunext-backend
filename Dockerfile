# node:24-slim (Debian, glibc) y no Alpine: ONNX Runtime para Node, que ejecuta
# el modelo de la búsqueda semántica, se distribuye solo para glibc
# (prueba técnica de ONNX, openspec add-busqueda-semantica).
FROM node:24-slim AS build
WORKDIR /app
# ONNX Runtime trae en su paquete los binarios para CPU; sin esto, en linux/x64
# descarga además los de CUDA desde NuGet, sin verificar su integridad.
ENV ONNXRUNTIME_NODE_INSTALL=skip
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
# El modelo de embeddings (~130 MB) queda dentro de la imagen: el API no lo
# descarga al arrancar ni depende de Hugging Face en producción.
# Se descarga la revisión fijada (E5_MODEL_REVISION) y sus archivos se copian a
# /app/models/<modelo>/, donde Transformers.js los busca sin conexión.
RUN node -e "import('./dist/modules/opportunity/infrastructure/out/embedding/transformers-embedder.js').then((m) => new m.TransformersEmbedder({ cacheDir: '/app/models' }).embed(['passage: ok']))" \
  && cp -R /app/models/Xenova/multilingual-e5-small/[0-9a-f]*/. /app/models/Xenova/multilingual-e5-small/

FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV ONNXRUNTIME_NODE_INSTALL=skip
ENV EMBEDDINGS_CACHE_DIR=/app/models
ENV EMBEDDINGS_ALLOW_REMOTE=false
COPY package*.json ./
# npm solo hace falta para instalar: se quita de la imagen final, que arranca
# con node, para no arrastrar las vulnerabilidades de sus dependencias.
# De ONNX Runtime quedan solo los binarios de Linux (~220 MB menos). sharp y
# onnxruntime-web se quedan: Transformers.js los importa al cargar.
RUN npm ci --omit=dev \
  && rm -rf node_modules/onnxruntime-node/bin/napi-v6/darwin node_modules/onnxruntime-node/bin/napi-v6/win32 \
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
# Arreglos de seguridad de Debian que la etiqueta node:24-slim aún no trae
# (el security gate de Trivy falla con vulnerabilidades corregidas sin aplicar).
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/dist ./dist
COPY --from=build /app/models ./models
# Sin privilegios de root en ejecución.
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
