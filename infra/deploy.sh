#!/usr/bin/env bash
# Create or update the portal in Azure. Safe to rerun: existing secrets are read back from the running app.
#   infra/deploy.sh                       platform only (first run)
#   infra/deploy.sh --build               build both images from this folder in the registry, then roll them out
#   infra/deploy.sh --image portal:TAG    roll out (or back to) an image already in the registry
#   infra/deploy.sh --github-app FILE     also set the GitHub App credentials (JSON from infra/github-app.mjs)
# ASSISTANTS_ON=true puts AI Assistants in the place of the assistant of before (docs/design/2027-01-01-assistants-migration.md). Say so on every rollout.
# Needs az (logged in, Owner on the subscription) and access to the DNS zone.
set -euo pipefail

SUBSCRIPTION=${SUBSCRIPTION:?set SUBSCRIPTION}
PORTAL_HOST=${PORTAL_HOST:?set PORTAL_HOST, e.g. portal.example.com}
DNS_SUBSCRIPTION=${DNS_SUBSCRIPTION:-$SUBSCRIPTION} DNS_RG=${DNS_RG:?set DNS_RG} DNS_ZONE=${DNS_ZONE:?set DNS_ZONE}
RG=${RG:-rg-caldova-kr-portal} LOCATION=${LOCATION:-koreacentral} APP=ca-portal
here=$(cd "$(dirname "$0")" && pwd)
build="" app_file="" pinned=""
while [ $# -gt 0 ]; do
  case "$1" in
    --build) build=1; shift ;;
    --image) pinned=$2; shift 2 ;;
    --github-app) app_file=$2; shift 2 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

umask 077
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT

image=""
echo '[]' > "$work/secrets.json"
if az containerapp show -n "$APP" -g "$RG" --subscription "$SUBSCRIPTION" -o none 2>/dev/null; then
  az containerapp secret list -n "$APP" -g "$RG" --subscription "$SUBSCRIPTION" --show-values -o json > "$work/secrets.json" 2>/dev/null
  image=$(az containerapp show -n "$APP" -g "$RG" --subscription "$SUBSCRIPTION" --query "properties.template.containers[0].image" -o tsv 2>/dev/null)
  case "$image" in *.azurecr.io/*) image=${image#*/} ;; *) image="" ;; esac
fi
image=${pinned:-$image}
if [ -n "$build" ]; then
  registry=$(az acr list -g "$RG" --subscription "$SUBSCRIPTION" --query "[0].name" -o tsv)
  tag=$(date -u +%Y%m%d%H%M%S)
  image="portal:$tag"
  (cd "$here/.." && az acr run -r "$registry" --subscription "$SUBSCRIPTION" -f acr-build.yaml --set tag="$tag" --timeout 7200 .)
fi
# The assistant goes with the portal it was built with. A portal from before there was one runs without: the assistant's
# app stays, so that its ingress is looked after like before, but Front Door no longer sends anything to it.
assistant="" assistant_on=true
if [ -n "$image" ]; then
  registry=$(az acr list -g "$RG" --subscription "$SUBSCRIPTION" --query "[0].name" -o tsv)
  tags=""
  # On its own line, so that a failure stops here instead of passing for a registry without an assistant.
  repositories=$(az acr repository list -n "$registry" --subscription "$SUBSCRIPTION" -o tsv)
  if grep -qx assistant <<<"$repositories"; then
    tags=$(az acr repository show-tags -n "$registry" --subscription "$SUBSCRIPTION" --repository assistant -o tsv)
  fi
  if grep -qxF -- "${image#*:}" <<<"$tags"; then
    assistant="assistant:${image#*:}"
  else
    assistant_on=false
    apps=$(az containerapp list -g "$RG" --subscription "$SUBSCRIPTION" --query "[?name=='ca-portal-assistant'].properties.template.containers[0].image" -o tsv)
    assistant=${apps#*/}
    echo "no assistant image for ${image#*:}: the assistant is switched off"
  fi
fi

az network list-service-tags --location "$LOCATION" --subscription "$SUBSCRIPTION" \
  --query "values[?name=='AzureFrontDoor.Backend'].properties.addressPrefixes[]" -o json > "$work/ranges.json"
WORK="$work" APP_FILE="$app_file" PORTAL_HOST="$PORTAL_HOST" IMAGE="$image" ASSISTANT_IMAGE="$assistant" ASSISTANT_ON="$assistant_on" ASSISTANTS_ON="${ASSISTANTS_ON:-false}" RG="$RG" LOCATION="$LOCATION" python3 - <<'PY'
import json, os, secrets
w = os.environ["WORK"]
have = {s["name"]: s.get("value") for s in json.load(open(f"{w}/secrets.json"))}
app = json.load(open(os.environ["APP_FILE"])) if os.environ["APP_FILE"] else {}
ranges = sorted(r for r in json.load(open(f"{w}/ranges.json")) if ":" not in r)
assert len(ranges) >= 50, "unexpectedly short Front Door range list"
values = {
    "location": os.environ["LOCATION"], "resourceGroupName": os.environ["RG"], "hostname": os.environ["PORTAL_HOST"],
    "image": os.environ["IMAGE"], "assistantImage": os.environ["ASSISTANT_IMAGE"], "assistantOn": os.environ["ASSISTANT_ON"] == "true", "frontDoorRanges": ranges,
    "postgresPassword": have.get("postgres-password") or secrets.token_urlsafe(32) + "aA1!",
    "assistantsOn": os.environ["ASSISTANTS_ON"] == "true",
    "assistantsDbPassword": have.get("assistants-db-password") or secrets.token_urlsafe(32) + "aA1!",
    "githubAppId": str(app.get("id") or have.get("github-app-id") or ""),
    "githubClientId": app.get("client_id") or have.get("github-client-id") or "",
    "githubClientSecret": app.get("client_secret") or have.get("github-client-secret") or "",
    "githubPrivateKey": app.get("pem") or have.get("github-private-key") or "",
}
if values["image"]:
    missing = [k for k in values if k.startswith("github") and not values[k]]
    assert not missing, f"GitHub App credentials missing: {missing} (use --github-app)"
json.dump({"$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#", "contentVersion": "1.0.0.0",
           "parameters": {k: {"value": v} for k, v in values.items()}}, open(f"{w}/params.json", "w"))
PY

# A stopped server cannot be updated
stopped=$(az postgres flexible-server list -g "$RG" --subscription "$SUBSCRIPTION" --query "[?state=='Stopped'].name" -o tsv 2>/dev/null || true)
[ -z "$stopped" ] || az postgres flexible-server start -n "$stopped" -g "$RG" --subscription "$SUBSCRIPTION" -o none

az deployment sub create -n caldova-portal -l "$LOCATION" --subscription "$SUBSCRIPTION" -f "$here/main.bicep" -p "@$work/params.json" \
  --query properties.outputs -o json > "$work/out.json"
out() { python3 -c "import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]]['value'])" "$work/out.json" "$1"; }

name=${PORTAL_HOST%."$DNS_ZONE"}
dns() { az network dns record-set "$@" --subscription "$DNS_SUBSCRIPTION" -g "$DNS_RG" -z "$DNS_ZONE" -o none; }
dns cname set-record -n "$name" -c "$(out endpointHost)" --ttl 300
token=$(out domainValidationToken)
current=$(az network dns record-set txt show -n "_dnsauth.$name" --subscription "$DNS_SUBSCRIPTION" -g "$DNS_RG" -z "$DNS_ZONE" --query "TXTRecords[].value[]" -o tsv 2>/dev/null || true)
if [ -n "$token" ] && [ "$current" != "$token" ]; then
  [ -z "$current" ] || dns txt delete -n "_dnsauth.$name" -y
  dns txt add-record -n "_dnsauth.$name" -v "$token"
fi

echo "portal:      https://$PORTAL_HOST"
echo "origin:      https://$(out appFqdn) (answers only through Front Door)"
echo "registry:    $(out registry)"
