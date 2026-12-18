# Docker Hub and dl.min.io no longer publish this release.
# Build the pinned upstream tag. https://github.com/minio/minio/releases/tag/RELEASE.2025-10-15T17-29-55Z
FROM golang:1.24-bookworm AS build

RUN apt-get update \
  && apt-get install -y --no-install-recommends git ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /src
ARG MINIO_REF=RELEASE.2025-10-15T17-29-55Z
RUN git clone --depth 1 --branch "${MINIO_REF}" https://github.com/minio/minio.git .
ENV CGO_ENABLED=0
RUN go build -trimpath -o /out/minio .

FROM debian:bookworm-slim
RUN apt-get update \
  && apt-get install -y --no-install-recommends curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
COPY --from=build /out/minio /usr/bin/minio
EXPOSE 9000 9001
ENTRYPOINT ["minio"]
