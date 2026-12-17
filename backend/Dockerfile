FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY src ./src
EXPOSE 4700
CMD ["sh", "-c", "node src/db/migrate.js && node src/db/seed.js && node src/server.js"]
