# Stage 1: build the React app into static files (dist/).
FROM node:22-alpine AS build
WORKDIR /app
# The Google client id is public (it ends up in the browser anyway), so a build arg is fine.
# vite.config.js reads it from process.env when no root .env is present.
ARG GOOGLE_CLIENT_ID=""
ENV GOOGLE_CLIENT_ID=$GOOGLE_CLIENT_ID
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve the static files with nginx, which also forwards /api to the backend.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
