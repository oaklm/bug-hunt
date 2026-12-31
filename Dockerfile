# The runner is root in here. The commands of a model run as other users, who can
# read neither the tasks with their hidden tests nor the API key.
FROM node:24-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 patch \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /bughunt
COPY . .
RUN chmod 700 /bughunt
ENV BUGHUNT_FIRST_UID=10000
ENTRYPOINT ["node"]
CMD ["run.mjs", "--help"]
