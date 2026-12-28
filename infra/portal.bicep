param location string
param hostname string
param image string
param frontDoorRanges array
@secure()
param postgresPassword string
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
            { name: 'github-app-id', value: githubAppId }
            { name: 'github-client-id', value: githubClientId }
            { name: 'github-client-secret', value: githubClientSecret }
            { name: 'github-private-key', value: githubPrivateKey }
          ]
        : [
            { name: 'postgres-password', value: postgresPassword }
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
            { name: 'APP_ID', value: portal.id }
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
