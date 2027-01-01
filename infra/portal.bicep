param location string
param hostname string
param image string
param assistantImage string
param assistantOn bool
@description('Whether AI Assistants takes the place of the assistant of before.')
param assistantsOn bool
@description('The model the assistant uses. It has to be available in the location.')
param assistantModel object = { name: 'gpt-6.2-sol', version: '2026-11-17', sku: 'GlobalStandard', capacity: 100 }
param frontDoorRanges array
@secure()
param postgresPassword string
@secure()
@description('Of the account that only has the database of AI Assistants.')
param assistantsDbPassword string
@secure()
param githubAppId string
@secure()
param githubClientId string
@secure()
param githubClientSecret string
@secure()
param githubPrivateKey string

var suffix = take(uniqueString(resourceGroup().id), 6)
var appName = 'ca-portal'
var ready = !empty(image)
var withAssistant = !empty(assistantImage)

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-portal-${suffix}'
  location: location
  properties: { sku: { name: 'PerGB2018' }, retentionInDays: 30, workspaceCapping: { dailyQuotaGb: 1 } }
}

/* ── network: the database is reachable only from inside ── */

resource vnet 'Microsoft.Network/virtualNetworks@2024-05-01' = {
  name: 'vnet-portal'
  location: location
  properties: {
    addressSpace: { addressPrefixes: ['10.40.0.0/16'] }
    subnets: [
      {
        name: 'apps'
        properties: {
          addressPrefix: '10.40.0.0/24'
          delegations: [{ name: 'aca', properties: { serviceName: 'Microsoft.App/environments' } }]
        }
      }
      {
        name: 'postgres'
        properties: {
          addressPrefix: '10.40.1.0/28'
          delegations: [{ name: 'pg', properties: { serviceName: 'Microsoft.DBforPostgreSQL/flexibleServers' } }]
        }
      }
    ]
  }
}

resource pgZone 'Microsoft.Network/privateDnsZones@2024-06-01' = {
  name: 'portal-${suffix}.private.postgres.database.azure.com'
  location: 'global'
  resource link 'virtualNetworkLinks' = {
    name: 'vnet-portal'
    location: 'global'
    properties: { registrationEnabled: false, virtualNetwork: { id: vnet.id } }
  }
}

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: 'pg-portal-${suffix}'
  location: location
  sku: { name: 'Standard_B1ms', tier: 'Burstable' }
  properties: {
    version: '16'
    administratorLogin: 'portal'
    administratorLoginPassword: postgresPassword
    storage: { storageSizeGB: 32, autoGrow: 'Disabled' }
    backup: { backupRetentionDays: 7, geoRedundantBackup: 'Disabled' }
    highAvailability: { mode: 'Disabled' }
    network: { delegatedSubnetResourceId: vnet.properties.subnets[1].id, privateDnsZoneArmResourceId: pgZone.id }
  }
  dependsOn: [pgZone::link]
}

/* ── registry and identities ── */

resource acr 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: 'crportal${suffix}'
  location: location
  sku: { name: 'Basic' }
  properties: { adminUserEnabled: false }
}

resource appIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-portal'
  location: location
}

resource updaterIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-portal-ranges'
  location: location
}

resource pull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: acr
  name: guid(acr.id, appIdentity.id, 'pull')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// The portal starts its database when someone signs in after it was stopped (packages/backend/src/database.ts).
resource databaseStarter 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(resourceGroup().id, 'database-starter')
  properties: {
    roleName: 'Caldova Portal Database Starter'
    description: 'Start the PostgreSQL server of the portal'
    type: 'CustomRole'
    permissions: [{ actions: ['Microsoft.DBforPostgreSQL/flexibleServers/start/action'] }]
    assignableScopes: [resourceGroup().id]
  }
}

resource startDatabase 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: postgres
  name: guid(postgres.id, appIdentity.id, 'database-starter')
  properties: {
    roleDefinitionId: databaseStarter.id
    principalId: appIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

/* ── Front Door Standard with its own WAF rules ── */

resource waf 'Microsoft.Network/FrontDoorWebApplicationFirewallPolicies@2024-02-01' = {
  name: 'wafportal${suffix}'
  location: 'global'
  sku: { name: 'Standard_AzureFrontDoor' }
  properties: {
    policySettings: { enabledState: 'Enabled', mode: 'Prevention' }
    customRules: {
      rules: [
        {
          name: 'AllowedMethods'
          priority: 10
          ruleType: 'MatchRule'
          action: 'Block'
          matchConditions: [
            { matchVariable: 'RequestMethod', operator: 'Equal', negateCondition: true, matchValue: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }
          ]
        }
        {
          name: 'SignInRate'
          priority: 20
          ruleType: 'RateLimitRule'
          rateLimitDurationInMinutes: 1
          rateLimitThreshold: 60
          action: 'Block'
          matchConditions: [
            { matchVariable: 'RequestUri', operator: 'Contains', transforms: ['Lowercase'], matchValue: ['/api/auth/'] }
          ]
        }
        {
          name: 'OverallRate'
          priority: 30
          ruleType: 'RateLimitRule'
          rateLimitDurationInMinutes: 1
          rateLimitThreshold: 1000
          action: 'Block'
          matchConditions: [
            { matchVariable: 'RequestUri', operator: 'Any', matchValue: [] }
          ]
        }
      ]
    }
  }
}

resource frontDoor 'Microsoft.Cdn/profiles@2024-09-01' = {
  name: 'afd-portal'
  location: 'global'
  sku: { name: 'Standard_AzureFrontDoor' }
  properties: { originResponseTimeoutSeconds: 120 }

  resource domain 'customDomains' = {
    name: 'portal'
    properties: { hostName: hostname, tlsSettings: { certificateType: 'ManagedCertificate', minimumTlsVersion: 'TLS12' } }
  }

  resource endpoint 'afdEndpoints' = {
    name: 'portal-${suffix}'
    location: 'global'
    properties: { enabledState: 'Enabled' }

    resource route 'routes' = {
      name: 'all'
      properties: {
        customDomains: [{ id: domain.id }]
        originGroup: { id: origins.id }
        patternsToMatch: ['/*']
        supportedProtocols: ['Http', 'Https']
        httpsRedirect: 'Enabled'
        forwardingProtocol: 'HttpsOnly'
        linkToDefaultDomain: 'Disabled'
        enabledState: 'Enabled'
      }
      dependsOn: [origins::app]
    }

    // More specific than the one above, so it wins for these paths.
    resource assistantRoute 'routes' = if (withAssistant) {
      name: 'assistant'
      properties: {
        customDomains: [{ id: domain.id }]
        originGroup: { id: assistantOrigins.id }
        patternsToMatch: [
          '/api/assistant'
          '/api/assistant/*'
          '/api/assistants'
          '/api/assistants/*'
          '/api/screens'
          '/api/screens/*'
        ]
        supportedProtocols: ['Http', 'Https']
        httpsRedirect: 'Enabled'
        forwardingProtocol: 'HttpsOnly'
        linkToDefaultDomain: 'Disabled'
        enabledState: assistantOn ? 'Enabled' : 'Disabled'
        ruleSets: [{ id: assistantRules.id }]
      }
      dependsOn: [assistantOrigins::app, assistantRules::noPages]
    }
  }

  // The assistant shares the portal's address, and a page from there could act as the person signed in. Whatever its
  // backend answers, here it becomes a document without an origin, and it sets no cookies.
  resource assistantRules 'ruleSets' = if (withAssistant) {
    name: 'assistant'

    resource noPages 'rules' = if (withAssistant) {
      name: 'NoPages'
      properties: {
        order: 1
        matchProcessingBehavior: 'Continue'
        conditions: []
        actions: [
          {
            name: 'ModifyResponseHeader'
            parameters: {
              typeName: 'DeliveryRuleHeaderActionParameters'
              headerAction: 'Append' // the comma makes it a policy of its own, on top of the one that is there
              headerName: 'Content-Security-Policy'
              value: ', sandbox allow-scripts'
            }
          }
          {
            name: 'ModifyResponseHeader'
            parameters: { typeName: 'DeliveryRuleHeaderActionParameters', headerAction: 'Delete', headerName: 'Set-Cookie' }
          }
        ]
      }
    }
  }

  resource assistantOrigins 'originGroups' = if (withAssistant) {
    name: 'assistant'
    properties: { loadBalancingSettings: { sampleSize: 4, successfulSamplesRequired: 3, additionalLatencyInMilliseconds: 50 } }

    resource app 'origins' = if (withAssistant) {
      name: 'aca'
      properties: {
        hostName: assistant!.properties.configuration.ingress.fqdn
        originHostHeader: assistant!.properties.configuration.ingress.fqdn
        httpsPort: 443
        priority: 1
        weight: 1000
        enforceCertificateNameCheck: true
      }
    }
  }

  resource origins 'originGroups' = {
    name: 'portal'
    properties: { loadBalancingSettings: { sampleSize: 4, successfulSamplesRequired: 3, additionalLatencyInMilliseconds: 50 } }

    resource app 'origins' = {
      name: 'aca'
      properties: {
        hostName: portal.properties.configuration.ingress.fqdn
        originHostHeader: portal.properties.configuration.ingress.fqdn
        httpsPort: 443
        priority: 1
        weight: 1000
        enforceCertificateNameCheck: true
      }
    }
  }

  resource security 'securityPolicies' = {
    name: 'waf'
    properties: {
      parameters: {
        type: 'WebApplicationFirewall'
        wafPolicy: { id: waf.id }
        associations: [{ domains: [{ id: domain.id }, { id: endpoint.id }], patternsToMatch: ['/*'] }]
      }
    }
  }
}

resource frontDoorLogs 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  scope: frontDoor
  name: 'waf-and-access'
  properties: {
    workspaceId: logs.id
    logs: [
      { category: 'FrontDoorAccessLog', enabled: true }
      { category: 'FrontDoorWebApplicationFirewallLog', enabled: true }
    ]
  }
}

/* ── the app ── */

resource env 'Microsoft.App/managedEnvironments@2024-10-02-preview' = {
  name: 'cae-portal'
  location: location
  properties: {
    vnetConfiguration: { infrastructureSubnetId: vnet.properties.subnets[0].id, internal: false }
    workloadProfiles: [{ name: 'Consumption', workloadProfileType: 'Consumption' }]
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: { customerId: logs.properties.customerId, sharedKey: logs.listKeys().primarySharedKey }
    }
  }
}

resource portal 'Microsoft.App/containerApps@2024-10-02-preview' = {
  name: appName
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${appIdentity.id}': {} } }
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: acr.properties.loginServer, identity: appIdentity.id }]
      ingress: {
        external: true
        targetPort: ready ? 7007 : 80
        transport: 'auto'
        allowInsecure: false
        // First of two checks that a request came through our Front Door; the second is the X-Azure-FDID check in
        // the backend, because every Azure customer's Front Door uses these ranges. Kept current by the job below.
        ipSecurityRestrictions: [
          for (range, i) in frontDoorRanges: { name: 'afd-${i}', action: 'Allow', ipAddressRange: range }
        ]
      }
      secrets: ready
        ? [
            { name: 'postgres-password', value: postgresPassword }
            { name: 'assistants-db-password', value: assistantsDbPassword }
            { name: 'github-app-id', value: githubAppId }
            { name: 'github-client-id', value: githubClientId }
            { name: 'github-client-secret', value: githubClientSecret }
            { name: 'github-private-key', value: githubPrivateKey }
          ]
        : [
            { name: 'postgres-password', value: postgresPassword }
            { name: 'assistants-db-password', value: assistantsDbPassword }
          ]
    }
    template: {
      scale: { minReplicas: 1, maxReplicas: 1 }
      containers: [
        {
          name: 'portal'
          image: ready ? '${acr.properties.loginServer}/${image}' : 'mcr.microsoft.com/azuredocs/containerapps-helloworld:latest'
          resources: { cpu: json('0.75'), memory: '1.5Gi' }
          env: ready
            ? [
                { name: 'PORTAL_BASE_URL', value: 'https://${hostname}' }
                { name: 'FRONT_DOOR_ID', value: frontDoor.properties.frontDoorId }
                { name: 'POSTGRES_HOST', value: postgres.properties.fullyQualifiedDomainName }
                { name: 'POSTGRES_ID', value: postgres.id }
                { name: 'PORTAL_IDENTITY_CLIENT_ID', value: appIdentity.properties.clientId }
                { name: 'POSTGRES_USER', value: 'portal' }
                { name: 'POSTGRES_PASSWORD', secretRef: 'postgres-password' }
                { name: 'ASSISTANTS_DB_PASSWORD', secretRef: 'assistants-db-password' } // to make that account
                { name: 'ASSISTANTS_ON', value: assistantsOn ? 'true' : 'false' }
                { name: 'GITHUB_APP_ID', secretRef: 'github-app-id' }
                { name: 'GITHUB_APP_CLIENT_ID', secretRef: 'github-client-id' }
                { name: 'GITHUB_APP_CLIENT_SECRET', secretRef: 'github-client-secret' }
                { name: 'GITHUB_APP_PRIVATE_KEY', secretRef: 'github-private-key' }
              ]
            : []
          probes: ready
            ? [
                { type: 'Startup', httpGet: { path: '/.backstage/health/v1/readiness', port: 7007 }, periodSeconds: 10, failureThreshold: 60 } // time to start the database first
                { type: 'Readiness', httpGet: { path: '/.backstage/health/v1/readiness', port: 7007 }, periodSeconds: 10 }
                { type: 'Liveness', httpGet: { path: '/.backstage/health/v1/liveness', port: 7007 }, periodSeconds: 30 }
              ]
            : []
        }
      ]
    }
  }
  dependsOn: [pull]
}

/* ── the assistant: a backend and an identity of its own, without the portal's secrets ── */

resource assistantIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-portal-assistant'
  location: location
}

resource assistantPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: acr
  name: guid(acr.id, assistantIdentity.id, 'pull')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '7f951dda-4ed3-4680-a7ca-43fe172d538d')
    principalId: assistantIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

// No keys: only the identity above may ask.
resource openai 'Microsoft.CognitiveServices/accounts@2024-10-01' = if (withAssistant) {
  name: 'oai-portal-${suffix}'
  location: location
  kind: 'OpenAI'
  sku: { name: 'S0' }
  properties: { customSubDomainName: 'oai-portal-${suffix}', disableLocalAuth: true, publicNetworkAccess: 'Enabled' }

  resource model 'deployments' = if (withAssistant) {
    name: assistantModel.name
    sku: { name: assistantModel.sku, capacity: assistantModel.capacity }
    properties: { model: { format: 'OpenAI', name: assistantModel.name, version: assistantModel.version } }
  }
}

resource useModel 'Microsoft.Authorization/roleAssignments@2022-04-01' = if (withAssistant) {
  scope: openai
  name: guid(openai.id, assistantIdentity.id, 'openai-user')
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '5e0bd9bd-7b93-4f28-af87-19fc36ad61bd') // Cognitive Services OpenAI User
    principalId: assistantIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource assistant 'Microsoft.App/containerApps@2024-10-02-preview' = if (withAssistant) {
  name: 'ca-portal-assistant'
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${assistantIdentity.id}': {} } }
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      registries: [{ server: acr.properties.loginServer, identity: assistantIdentity.id }]
      secrets: [{ name: 'assistants-db-password', value: assistantsDbPassword }]
      ingress: {
        external: true
        targetPort: 7007
        transport: 'auto'
        allowInsecure: false
        // The same two checks as for the portal
        ipSecurityRestrictions: [
          for (range, i) in frontDoorRanges: { name: 'afd-${i}', action: 'Allow', ipAddressRange: range }
        ]
      }
    }
    template: {
      scale: { minReplicas: 1, maxReplicas: 1 } // conversations are in its memory
      containers: [
        {
          name: 'assistant'
          image: '${acr.properties.loginServer}/${assistantImage}'
          resources: { cpu: json('0.5'), memory: '1Gi' }
          env: [
            { name: 'PORTAL_BASE_URL', value: 'https://${hostname}' }
            { name: 'FRONT_DOOR_ID', value: frontDoor.properties.frontDoorId }
            { name: 'ASSISTANT_ENDPOINT', value: 'https://oai-portal-${suffix}.openai.azure.com/openai/v1' }
            { name: 'ASSISTANT_DEPLOYMENT', value: assistantModel.name }
            { name: 'ASSISTANT_IDENTITY_CLIENT_ID', value: assistantIdentity.properties.clientId }
            { name: 'ASSISTANTS_ON', value: assistantsOn ? 'true' : 'false' }
            { name: 'ASSISTANTS_DB_HOST', value: postgres.properties.fullyQualifiedDomainName }
            { name: 'ASSISTANTS_DB_PASSWORD', secretRef: 'assistants-db-password' }
          ]
          probes: [
            { type: 'Startup', httpGet: { path: '/.backstage/health/v1/readiness', port: 7007 }, periodSeconds: 5, failureThreshold: 30 }
            { type: 'Readiness', httpGet: { path: '/.backstage/health/v1/readiness', port: 7007 }, periodSeconds: 10 }
            { type: 'Liveness', httpGet: { path: '/.backstage/health/v1/liveness', port: 7007 }, periodSeconds: 30 }
          ]
        }
      ]
    }
  }
  dependsOn: [assistantPull, useModel]
}

/* ── keeps the allowed ranges current ── */

resource rangeWriter 'Microsoft.Authorization/roleDefinitions@2022-04-01' = {
  name: guid(resourceGroup().id, 'range-writer')
  properties: {
    roleName: 'Caldova Portal Range Writer'
    description: 'Update the ingress ranges of the portal container app'
    type: 'CustomRole'
    permissions: [
      {
        actions: [
          'Microsoft.App/containerApps/read'
          'Microsoft.App/containerApps/write'
          'Microsoft.App/managedEnvironments/read'
          'Microsoft.App/managedEnvironments/join/action'
          'Microsoft.ManagedIdentity/userAssignedIdentities/assign/action'
        ]
      }
    ]
    assignableScopes: [resourceGroup().id]
  }
}

resource writeRanges 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(resourceGroup().id, updaterIdentity.id, 'range-writer')
  properties: {
    roleDefinitionId: rangeWriter.id
    principalId: updaterIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}

resource updater 'Microsoft.App/jobs@2024-10-02-preview' = {
  name: 'job-portal-ranges'
  location: location
  identity: { type: 'UserAssigned', userAssignedIdentities: { '${updaterIdentity.id}': {} } }
  properties: {
    environmentId: env.id
    workloadProfileName: 'Consumption'
    configuration: {
      triggerType: 'Schedule'
      scheduleTriggerConfig: { cronExpression: '0 18 * * *' } // 03:00 KST
      replicaTimeout: 600
      replicaRetryLimit: 2
    }
    template: {
      containers: [
        {
          name: 'ranges'
          image: 'mcr.microsoft.com/azure-cli:2.77.0'
          resources: { cpu: json('0.5'), memory: '1Gi' }
          command: ['/bin/bash', '-c', loadTextContent('update-ranges.sh')]
          env: [
            { name: 'CLIENT_ID', value: updaterIdentity.properties.clientId }
            { name: 'SUBSCRIPTION', value: subscription().subscriptionId }
            { name: 'LOCATION', value: location }
            { name: 'APP_IDS', value: withAssistant ? '${portal.id} ${assistant.id}' : portal.id }
          ]
        }
      ]
    }
  }
}

output registry string = acr.name
output appName string = portal.name
output appFqdn string = portal.properties.configuration.ingress.fqdn
output endpointHost string = frontDoor::endpoint.properties.hostName
output domainValidationToken string = frontDoor::domain.properties.validationProperties.validationToken
output frontDoorId string = frontDoor.properties.frontDoorId
output updaterPrincipalId string = updaterIdentity.properties.principalId
