# One image: the React app and the Rust server.
# Render sets PORT and DATABASE_URL. The password stays out of the image.

FROM node:24-bookworm-slim AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM rust:1-bookworm AS backend
WORKDIR /src/backend
COPY backend/Cargo.toml backend/Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release
COPY backend/ ./
RUN touch src/main.rs && cargo build --release

FROM debian:bookworm-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=backend /src/backend/target/release/rzn-backend /app/rzn-backend
COPY --from=frontend /src/frontend/dist /app/static
ENV STATIC_DIR=/app/static
EXPOSE 3000
USER nobody
CMD ["/app/rzn-backend"]
