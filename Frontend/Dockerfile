# Etape 1 : Node installe les dependances et construit le site
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Etape 2 : Nginx sert les fichiers construits (Node n'est pas dans l'image finale)
FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/georisk-web/browser /usr/share/nginx/html
EXPOSE 80
