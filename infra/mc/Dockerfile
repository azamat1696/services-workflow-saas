# The minio/mc image is no longer pullable. Use the pinned GitHub release binary.
FROM debian:bookworm-slim

ARG TARGETARCH
ARG MC_REF=RELEASE.2025-08-13T08-35-41Z
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* \
  && curl -fsSL "https://github.com/minio/mc/releases/download/${MC_REF}/mc.linux-${TARGETARCH}.${MC_REF}" -o /usr/bin/mc \
  && chmod +x /usr/bin/mc

ENTRYPOINT ["mc"]
