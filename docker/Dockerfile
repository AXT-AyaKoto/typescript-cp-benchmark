FROM ubuntu:24.04

ARG ENV_DIR
ENV DEBIAN_FRONTEND=noninteractive

RUN test -n "${ENV_DIR}" || (echo "ERROR: ENV_DIR build-arg is required" >&2 && exit 1)

RUN apt-get update && apt-get install -y --no-install-recommends \
    bash \
    build-essential \
    ca-certificates \
    coreutils \
    curl \
    git \
    gnupg \
    jq \
    pkg-config \
    python3 \
    time \
    unzip \
    wget \
    xz-utils \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -s /bin/bash runner \
    && mkdir -p /judge /env /opt/judge-base \
    && chown -R runner:runner /judge /opt/judge-base

COPY scripts/container-runner.sh /usr/local/bin/container-runner.sh
RUN chmod +x /usr/local/bin/container-runner.sh

COPY ${ENV_DIR}/ /env/
RUN chmod +x /env/install.sh \
    && /env/install.sh \
    && chown -R runner:runner /judge /opt/judge-base \
    && chmod -R a+rX /env /opt/judge-base

USER runner
WORKDIR /judge
