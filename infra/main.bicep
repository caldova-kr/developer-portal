// The portal's Azure resources. Deploy with infra/deploy.sh, which supplies the secrets and the Front Door ranges.
targetScope = 'subscription'

param location string = 'koreacentral'
param resourceGroupName string = 'rg-caldova-kr-portal'
param hostname string
@description('Image in the registry, e.g. portal:abc123. Empty while only the platform is being set up.')
param image string = ''
@description('The assistant\'s image, e.g. assistant:abc123. Empty: no assistant.')
param assistantImage string = ''
@description('Whether Front Door sends requests to the assistant.')
param assistantOn bool = true
@description('IPv4 ranges of the AzureFrontDoor.Backend service tag.')
param frontDoorRanges array

@secure()
param postgresPassword string
@secure()
param githubAppId string = ''
@description('App registration and tenant for the search in SharePoint and OneDrive. Empty: no such search.')
param companyDocsClientId string = ''
param companyDocsTenantId string = ''
@secure()
param githubClientId string = ''
@secure()
param githubClientSecret string = ''
@secure()
param githubPrivateKey string = ''

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: resourceGroupName
  location: location
  tags: { purpose: 'caldova-kr developer portal' }
}

// The one thing the range updater needs outside the resource group.
resource serviceTagReader 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(subscription().id, 'caldova-portal-service-tag-reader')
  properties: {
    roleName: 'Caldova Portal Service Tag Reader'
    description: 'Read the published service tag ranges'
    type: 'CustomRole'
    permissions: [{ actions: ['Microsoft.Network/locations/serviceTags/read'] }]
    assignableScopes: [subscription().id]
  }
}

module portal 'portal.bicep' = {
  scope: rg
  name: 'portal'
  params: {
    location: location
    hostname: hostname
    image: image
    assistantImage: assistantImage
    assistantOn: assistantOn
    companyDocsClientId: companyDocsClientId
    companyDocsTenantId: companyDocsTenantId
    frontDoorRanges: frontDoorRanges
    postgresPassword: postgresPassword
    githubAppId: githubAppId
    githubClientId: githubClientId
    githubClientSecret: githubClientSecret
    githubPrivateKey: githubPrivateKey
  }
}

resource readTags 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(subscription().id, resourceGroupName, 'service-tags')
  properties: {
    roleDefinitionId: serviceTagReader.id
    principalId: portal.outputs.updaterPrincipalId
    principalType: 'ServicePrincipal'
  }
}

output registry string = portal.outputs.registry
output appName string = portal.outputs.appName
output appFqdn string = portal.outputs.appFqdn
output endpointHost string = portal.outputs.endpointHost
output domainValidationToken string = portal.outputs.domainValidationToken
output frontDoorId string = portal.outputs.frontDoorId
