# One container for every Studilo simulation (Cloud Run).
# Stage 1 builds all sims into /app/dist (portal at /, each sim at /<sim-id>/).
# Stage 2 serves that static folder with nginx on $PORT (Cloud Run sets it, default 8080).
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN node scripts/build-all.mjs --install --jobs 2

FROM nginx:1.27-alpine
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
ENV PORT=8080
EXPOSE 8080
