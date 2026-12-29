# Runs daily in a Container Apps job: allow exactly the current AzureFrontDoor.Backend ranges on the ingress of the portal
# and of its assistant.
# If this stops working the portal can become unreachable after a range change, but never more open.
set -euo pipefail
az login --identity --client-id "$CLIENT_ID" -o none
az account set -s "$SUBSCRIPTION"
API=2024-10-02-preview
want=$(az network list-service-tags -l "$LOCATION" \
  --query "values[?name=='AzureFrontDoor.Backend'].properties.addressPrefixes[]" -o tsv | grep -v : | sort)
[ "$(wc -l <<<"$want")" -ge 50 ] || { echo "unexpectedly short range list, nothing changed" >&2; exit 1; }
rules=$(awk '{printf "%s{\"name\":\"afd-%d\",\"action\":\"Allow\",\"ipAddressRange\":\"%s\"}", (NR>1?",":""), NR-1, $1}' <<<"$want")
for id in $APP_IDS; do
  have=$(az rest -u "https://management.azure.com$id?api-version=$API" \
    --query "properties.configuration.ingress.ipSecurityRestrictions[].ipAddressRange" -o tsv | sort)
  if [ "$want" = "$have" ]; then echo "${id##*/}: ranges are current ($(wc -l <<<"$want"))"; continue; fi
  az rest -m patch -u "https://management.azure.com$id?api-version=$API" -o none \
    --body "{\"properties\":{\"configuration\":{\"ingress\":{\"ipSecurityRestrictions\":[$rules]}}}}"
  echo "${id##*/}: ranges updated ($(wc -l <<<"$want"))"
done
