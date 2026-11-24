FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
# npm solo hace falta para instalar: se quita de la imagen final, que arranca
# con node, para no arrastrar las vulnerabilidades de sus dependencias.
RUN npm ci --omit=dev && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY --from=build /app/dist ./dist
# Sin privilegios de root en ejecución.
USER node
EXPOSE 3000
CMD ["node", "dist/main"]
