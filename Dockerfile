FROM node:20-alpine
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 4710
# Apply migrations, then start the server.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/index.js"]
