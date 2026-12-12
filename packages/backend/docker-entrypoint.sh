#!/bin/sh
set -eu

if [ "${PRISMA_DB_PUSH_ON_START:-false}" = "true" ]; then
  echo "Applying MongoDB schema and indexes"
  node node_modules/prisma/build/index.js db push --skip-generate
else
  echo "PRISMA_DB_PUSH_ON_START is disabled; schema must be applied by a reviewed release step"
fi

if [ "${AUTO_SEED:-false}" = "true" ]; then
  echo "AUTO_SEED=true: checking whether demo data is needed"
  node dist/seed.js
else
  echo "AUTO_SEED is not enabled; skipping demo seed"
fi

exec node dist/index.js
