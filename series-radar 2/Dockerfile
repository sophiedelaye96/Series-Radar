FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
ENV NODE_ENV=production DATABASE_PATH=/data/series-radar.db
VOLUME /data
EXPOSE 3000
# Le serveur web et le worker de surveillance tournent dans le même conteneur
CMD ["sh", "-c", "npm run worker & npm start"]
