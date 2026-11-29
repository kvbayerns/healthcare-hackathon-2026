# Deploy the Spring Boot backend to Azure Container Apps with GitHub Actions

This runbook sets up a **hackathon demo using synthetic data only**. Resource
names are examples: reuse sponsor-provided resources when available. Azure
resources incur costs; agree on the subscription, region and budget first.

> **Security:** The legacy dashboard at `/` retains configured Basic credentials. The `/operator/` APIs also support OIDC bearer tokens when `OPERATOR_OIDC_ENABLED=true`; Spring validates the issuer, audience and operator client role, and the Angular client marks every API request as OIDC-only. Practice endpoints require device Bearer tokens. Keep ingress restricted and require HTTPS. The local Keycloak realm is demo-only. The historical Quarkus audit and this runbook are not security assessments of the current Spring service.
>
> **Database migration:** Production uses Flyway and does not reset or seed
> data at startup. Existing nonempty schemas without Flyway history are not
> automatically baselined. Back up and migrate existing data explicitly.

## Agent execution contract

This runbook can be followed by a person or by an agent explicitly asked to
perform the deployment. Reading or editing the runbook is **not** authorization
to deploy it.

1. **Inspect first.** Check the current repository, workflow, Azure subscription,
   resource names, and existing configuration using read-only commands. Do not
   assume the examples are the actual resources or overwrite existing work.
2. **Collect the non-secret inputs:** subscription and tenant IDs, resource
   group, region, container app and environment, registry name and login server,
   PostgreSQL host/database/user, GitHub repository and deployment branch,
   ingress visibility, and approved budget. Ask the owner for missing choices.
3. **Request explicit approval before side effects:** creating or changing Azure
   resources, roles, secrets, firewall rules, public ingress, deployed images,
   workflows, commits, or pull requests. Identify the target, expected cost or
   exposure, and proposed change. Obtain separate approval before deleting
   anything or changing an existing database or access policy.
4. **Keep secrets out of the conversation and outputs.** Have an authorized
   person set database credentials directly in Azure's secret UI or an approved
   secret manager. Do not print secret values, tokens, connection strings with
   passwords, raw secret-bearing configuration, or patient data in logs, issue
   comments, screenshots, or the repository. GitHub Actions uses OIDC, not an
   Azure client secret.
5. **Verify each step before continuing.** Each numbered section below has a
   completion check. If access, approval, a prerequisite, or a check is missing,
   stop and report the blocker; do not claim a deployment succeeded or broaden
   access to work around it. Prefer reusing matching resources to creating
   duplicates.
6. **Report evidence:** list changed resources and files, checks run, the
   revision/image tag, reachable URL if approved, failures or skipped checks,
   outstanding risks, and any human actions still needed. Do not include secrets.

## Target architecture

```text
GitHub (main) → GitHub Actions → Azure Container Registry
                                      ↓
Browser / Flutter → HTTPS → Azure Container App → PostgreSQL Flexible Server
```

`services/planb_backend/Dockerfile` builds the Spring Boot service, which serves
the website and REST API on port `8080`. Its default image uses the in-memory
seeded H2 demo profile. This runbook builds with `SPRING_BUILD_PROFILE=prod`
and sets `SPRING_PROFILES_ACTIVE=prod` for PostgreSQL; do not use the demo profile
for persistent or real data. Cosmos DB NoSQL is not a drop-in replacement for the
current JDBC/Hibernate access. The original Quarkus service remains available
for comparison under `archive/status-backend/`.

The optional Flutter practice web app is not built by the Dockerfile. To include
it, build it with `REQUIRE_HTTPS=true ./scripts/build-web-app.sh` before creating
the Docker build context; the script replaces the existing generated
`services/planb_backend/src/main/resources/static/app/` directory. A clean CI
checkout has no web build unless the workflow adds that build step.

## 1. Confirm prerequisites and resource names

- Access to the Azure subscription and resource group, with permission to create
  resources or use existing ones.
- An authorized person to assign Azure roles and create a Microsoft Entra app
  and federated credential.
- Access to GitHub repository settings for Actions secrets and variables.
- Java 25 or newer, Node.js 20 or newer, npm and a Docker-compatible runtime
  for local tests; the PostgreSQL tests use isolated Testcontainers. Azure CLI
  is needed for the command in step 5.
- An approved region, budget, network design, deployment branch, and owner.

If the organizers provision Azure resources, use **Issues → New issue → Request
Azure Services** in this repository. Request a Container Apps environment and
app, Container Registry, PostgreSQL Flexible Server, Log Analytics, and OIDC/RBAC
permissions. Check the request template for the applicable deadline. Never post
credentials, tokens, or patient data in the request.

| Resource | Example only |
| --- | --- |
| Resource group | `rg-kvb-demo` |
| Container Apps environment | `cae-kvb-demo` |
| Container app | `ca-status-backend` |
| Container registry | `acrkvbdemo123` |
| PostgreSQL server | `psql-kvb-demo-123` |
| PostgreSQL database | `insthealthcom` |

Registry and PostgreSQL server names must be globally unique. Replace every
placeholder and example name with an approved value. Skip creation when a
suitable resource already exists.

**Done when:** the inputs and approvals above are known, or missing items are
reported to the owner.

## 2. Create or identify the Azure Container Registry

1. In the [Azure portal](https://portal.azure.com), open **Container registries
   → Create**, or select the existing registry.
2. For a new registry, select the approved subscription, resource group, name,
   region, and a suitable tier such as **Basic**. Create it without enabling the
   registry admin user; use Microsoft Entra and role assignments instead.
3. Record the **login server**, e.g. `acrkvbdemo123.azurecr.io`, and registry
   name without `.azurecr.io`.
4. Record whether the registry uses classic **RBAC** or **RBAC + ABAC Repository
   Permissions**; steps 5 and 8 use different roles for each mode.

**Done when:** the intended registry exists and its login server and permission
mode are known.

## 3. Create or identify the environment and container app

1. In the Azure portal, open **Container Apps → Create**, or select an existing
   app approved for this deployment.
2. Select the subscription and resource group; name the example app
   `ca-status-backend`.
3. Create or select a **Container Apps environment**. For a new demo environment,
   select a **Consumption** profile and connect or create a Log Analytics
   workspace.
4. For initial creation, use the portal's **quickstart/example image**. Step 10
   builds and deploys the application image.
5. Enable HTTP ingress. Use **internal** if public access has not been approved.
   Internet access later requires an environment with a public endpoint as well
   as external app ingress.
6. Create the app. The example image may use a different port; step 9 sets the
   Spring Boot target port to `8080`.

**Done when:** the app exists in the intended environment and its ingress
visibility is known.

## 4. Set up PostgreSQL

1. In the Azure portal, open **Azure Database for PostgreSQL flexible servers →
   Create**, or select the approved existing server.
2. For a new server, choose the approved subscription, resource group, region,
   name, and a small available configuration. Review the cost before creation.
3. Have an authorized person configure a username and strong password through
   the approved secret-handling process.
4. Create or select the `insthealthcom` database. The application user needs
   database access and schema permissions to create tables and sequences.
5. Configure connectivity from Container Apps:
   - Prefer a private connection/VNet with working DNS.
   - For a short-lived demo, public access with narrowly scoped firewall rules
     may be used if approved. Allow the environment's outbound IP addresses;
     these can change unless fixed egress is configured.

> **Warning:** “Allow public access from any Azure service” also allows
> connections from other customers' Azure subscriptions. It is not restricted
> to your subscription. Use it only after an explicit risk decision, never as
> protection for real health data.

The `prod` profile applies versioned Flyway migrations and validates the
Hibernate schema. Use a fresh approved database for the demo. For an existing
nonempty schema without Flyway history, preserve a verified backup and plan a
separate data-preserving migration; do not enable automatic baselining blindly.

**Done when:** the database exists, network and schema permissions are approved,
and the host, database name, user and secret owner are known.

## 5. Authorize the app to pull images

The **container app** needs its own managed identity to pull the private image:

1. Container App → **Settings → Identity → System assigned**: enable and save.
2. Container Registry → **Access control (IAM) → Add role assignment**.
3. Select the app's managed identity and assign the appropriate registry role:
   - Classic RBAC: `AcrPull`.
   - RBAC + ABAC: `Container Registry Repository Reader`.
4. Configure the app's registry connection to use the system-assigned identity.
   If the portal does not offer this, use Azure CLI with the approved values:

   ```bash
   az login
   az account set --subscription "<SUBSCRIPTION_ID>"
   az containerapp registry set \
     --name "ca-status-backend" \
     --resource-group "rg-kvb-demo" \
     --server "<ACR_LOGIN_SERVER>" \
     --identity system
   ```

   Role propagation may take several minutes. ARM-token authentication must be
   enabled for managed-identity image pulls; see the
   [Microsoft guide](https://learn.microsoft.com/azure/container-apps/managed-identity-image-pull).

**Done when:** the app identity, appropriate pull role, and registry identity
configuration are present. The actual image pull is verified in step 11.

## 6. Configure the database in the container app

1. Under Container App → **Settings → Secrets**, an authorized person creates
   secret `db-password` and a separate strong staff password using an approved
   secret-handling process.
2. In the container configuration under **Environment variables**, set:

   | Variable | Value |
   | --- | --- |
   | `DB_URL` | `jdbc:postgresql://<SERVER>.postgres.database.azure.com:5432/insthealthcom?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory` |
   | `DB_USERNAME` | PostgreSQL username |
   | `DB_PASSWORD` | Secret reference to `db-password` |
   | `SPRING_PROFILES_ACTIVE` | `prod` |
   | `STAFF_AUTH_USERNAME` | Staff username |
   | `STAFF_AUTH_PASSWORD` | Secret reference to the staff password |
   | `OPERATOR_OIDC_ENABLED` | Optional; set `true` only after configuring the OIDC provider below |
   | `OPERATOR_OIDC_AUTHORITY` | Browser-reachable OIDC authority URL, e.g. `https://id.example/realms/kvb` |
   | `OPERATOR_OIDC_CLIENT_ID` | Public SPA client ID |
   | `OPERATOR_OIDC_ISSUER_URI` | Exact `iss` value in access tokens |
   | `OPERATOR_OIDC_JWK_SET_URI` | Backend-reachable JSON Web Key Set endpoint |
   | `OPERATOR_OIDC_AUDIENCE` | Required access-token audience, normally `operator-api` |
   | `DASHBOARD_OTHER_MODE_URL` | Optional URL of a separately deployed demo dashboard; never share its database with production |

3. Use the actual host and database name. `verify-full` checks the certificate
   and hostname; the issuing CA must be trusted by the image's Java truststore.
   Do not use `localhost` as the Azure database host. Configure proxy forwarding
   only for trusted proxies so same-origin checks see the external HTTPS origin.
4. Save the settings and create a new revision if required. The database and
   staff credentials have no production defaults.

**Done when:** the app configuration contains the intended non-secret values and
the secret reference. Check secret names/references only, not secret values.

## 7. Create the GitHub identity for Azure OIDC

GitHub Actions uses its **own** identity, separate from the app's managed
identity. No long-lived Azure client secret is needed.

1. Azure Portal → **Microsoft Entra ID → App registrations → New registration**.
2. Choose a name such as `github-kvb-status-deploy` and **Single tenant**.
3. Record the **Application (client) ID**, **Directory (tenant) ID**, and Azure
   **Subscription ID**.
4. App Registration → **Certificates & secrets → Federated credentials → Add
   credential** → **GitHub Actions deploying Azure resources**.
5. Enter the exact GitHub organization and repository; choose entity type
   **Branch** and branch **`main`**. The usual audience is
   `api://AzureADTokenExchange`. Save.

The sample workflow does not use a GitHub Environment. If one is added later,
the federated credential must match the environment instead of the branch.
Protect `main` and workflow changes with branch protection and review.

**Done when:** the federated credential matches the intended repository and
branch, and the three IDs are available to the authorized operator.

## 8. Configure Azure roles and GitHub values

Assign the Entra app's service principal these roles through **Access control
(IAM)**:

| Scope | Classic RBAC | RBAC + ABAC |
| --- | --- | --- |
| Container registry | `AcrPush` and `Reader` for registry metadata | `Container Registry Repository Writer` and `Reader` for registry metadata |
| Existing container app only | `Contributor` | `Contributor` |

`Contributor` on the individual app is convenient for a demo but broad. For
long-term use, consider a narrower deployment role. The identity does not need
permission to create resource groups or databases.

In GitHub → **Settings → Secrets and variables → Actions → Secrets**, add:

| Name | Value |
| --- | --- |
| `AZURE_CLIENT_ID` | Entra app client ID from step 7 |
| `AZURE_TENANT_ID` | Tenant ID |
| `AZURE_SUBSCRIPTION_ID` | Subscription ID |

These IDs are not passwords, but the Microsoft guide stores them as GitHub
secrets. Keep the database password in the container app's secret store.

Under **Actions → Variables**, add:

| Name | Example only |
| --- | --- |
| `AZURE_RESOURCE_GROUP` | `rg-kvb-demo` |
| `AZURE_CONTAINER_APP` | `ca-status-backend` |
| `AZURE_ACR_NAME` | `acrkvbdemo123` |
| `AZURE_ACR_LOGIN_SERVER` | `acrkvbdemo123.azurecr.io` |

**Done when:** role assignments have propagated and the required GitHub secret
and variable names exist. Do not retrieve or print secret values to verify them.

## 9. Configure ingress and health probes

Before deploying the application image, configure the container app's **Ingress**:

- Enable HTTP ingress with **target port `8080`**.
- Select **external** only if public access is approved; otherwise use **internal**.
- Leave insecure HTTP connections disabled; Azure provides HTTPS ingress.

The quickstart image may temporarily become unready after the port changes. A
demo can use `minReplicas=1` and `maxReplicas=1` to avoid cold starts, at an
ongoing cost.

Add HTTP health probes in the container configuration if desired:

| Probe | Path | Port |
| --- | --- | --- |
| Liveness | `/q/health/live` | `8080` |
| Readiness | `/q/health/ready` | `8080` |

Allow the startup probe enough time for JVM and database startup. Internal
ingress requires a suitably connected network for the tests in step 11.

**Done when:** the target port and approved visibility are configured, and the
probe and replica settings match the demo plan.

## 10. Add the GitHub Actions workflow

This example is not an active workflow or a deployment. After approval, create
`.github/workflows/deploy-status-backend.yml`:

```yaml
name: Deploy status backend

on:
  push:
    branches:
      - main
    paths:
      - "services/planb_backend/**"
      - "services/operator-client/**"
      - "contracts/**"
      - ".dockerignore"
      - ".github/workflows/deploy-status-backend.yml"
  workflow_dispatch:

permissions:
  contents: read
  id-token: write

concurrency:
  group: deploy-status-backend
  cancel-in-progress: false

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4

      - name: Set up Java 25
        uses: actions/setup-java@cf277c60eb25467037889841efdb72551f06f6c3 # v4
        with:
          distribution: temurin
          java-version: "25"
          cache: maven

      - name: Set up Node.js 26
        uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0
        with:
          node-version: '26'

      - name: Test
        working-directory: services/planb_backend
        run: ./mvnw -B verify

      - name: Sign in to Azure with OIDC
        uses: azure/login@7184910d9eb2b1c5e48f7073824a90609bb9b6d6 # v2.3.1
        with:
          client-id: ${{ secrets.AZURE_CLIENT_ID }}
          tenant-id: ${{ secrets.AZURE_TENANT_ID }}
          subscription-id: ${{ secrets.AZURE_SUBSCRIPTION_ID }}

      - name: Sign in to Azure Container Registry
        env:
          ACR_NAME: ${{ vars.AZURE_ACR_NAME }}
        run: az acr login --name "$ACR_NAME"

      - name: Build and push image
        env:
          ACR_SERVER: ${{ vars.AZURE_ACR_LOGIN_SERVER }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          IMAGE="$ACR_SERVER/status-backend:$IMAGE_TAG"
          docker build --platform linux/amd64 -f services/planb_backend/Dockerfile --build-arg SPRING_BUILD_PROFILE=prod -t "$IMAGE" .
          docker push "$IMAGE"

      - name: Deploy new revision
        env:
          RESOURCE_GROUP: ${{ vars.AZURE_RESOURCE_GROUP }}
          CONTAINER_APP: ${{ vars.AZURE_CONTAINER_APP }}
          ACR_SERVER: ${{ vars.AZURE_ACR_LOGIN_SERVER }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          az extension add --name containerapp --upgrade
          az containerapp update \
            --resource-group "$RESOURCE_GROUP" \
            --name "$CONTAINER_APP" \
            --image "$ACR_SERVER/status-backend:$IMAGE_TAG"
```

Bring the workflow to `main` through the approved branch/PR process. The merge
triggers it; alternatively, after the merge use **Actions → Deploy status
backend → Run workflow**. The commit SHA identifies the image version. Review
upstream releases and update the pinned Action commit SHAs through the
approved review process. `actions/setup-java` v4 is deprecated; review its
successor before updating the pin. Add appropriate controls for long-term use.

**Done when:** the approved workflow is on `main` and its run completes the
test, image push, and deployment steps successfully. A workflow file alone is
not evidence of a deployed application.

## 11. Verify the deployment

1. In GitHub **Actions**, inspect the run. Confirm tests, image push, and
   deployment succeeded; record the image's commit-SHA tag.
2. In Container App → **Revisions and replicas**, confirm the new revision is
   running and ready. Record the application URL if its disclosure is approved.
3. From an authorized network, request:

   ```text
   https://<APP-URL>/
   https://<APP-URL>/q/health/ready
   https://<APP-URL>/api/status
   ```

   Confirm the website loads, readiness reports healthy, and the staff API
   returns a JSON list only with the configured staff credentials. Staff write
   requests require `X-Requested-With: XMLHttpRequest`.
4. With approval to write demo data, create a synthetic practice account using
   authenticated staff access. Sign in as that practice, submit a synthetic
   status using its Bearer token, and confirm the staff API returns it. Do not
   print credentials or tokens. Confirm approved data persists after restart.

The production profile does not load demo seed data and never simulates
dashboard responses. The configured other-mode URL is only a link to a separate
deployment, not a runtime switch or a shared database.

**Done when:** the workflow and ready revision are verified, website and API
respond, and the approved synthetic write/read check passes. Report skipped
checks explicitly.

## 12. Troubleshooting and handoff

| Problem | First check |
| --- | --- |
| GitHub Azure login fails | Federated credential repository/branch, client/tenant/subscription IDs, and `id-token: write`. |
| Image push is unauthorized | GitHub identity, ACR role, and RBAC vs. ABAC mode. |
| Image pull fails | App managed identity, pull role, registry identity configuration, and ARM-token authentication. |
| App fails to start / database error | JDBC URL, secret reference, database permissions, TLS and firewall/VNet; inspect container logs without exposing secrets. |
| 502 / website unavailable | Revision and readiness, port `8080`, and ingress visibility. |

After the hackathon, agree with the owner on cleanup of demo data and resources.
PostgreSQL and continuously running replicas incur costs. Cleanup is destructive:
identify the exact resources and obtain approval before deletion.

**Done when:** the owner receives the evidence and remaining risks described in
the execution contract, and cleanup ownership is agreed.

## References

- [Azure Container Apps environments](https://learn.microsoft.com/azure/container-apps/environment)
- [Configure ingress](https://learn.microsoft.com/azure/container-apps/ingress-how-to)
- [Managed identity for image pulls](https://learn.microsoft.com/azure/container-apps/managed-identity-image-pull)
- [GitHub Actions with Azure OIDC](https://learn.microsoft.com/azure/developer/github/connect-from-azure-openid-connect)
- [ACR roles and ABAC](https://learn.microsoft.com/azure/container-registry/container-registry-rbac-built-in-roles-overview)
- [PostgreSQL firewall](https://learn.microsoft.com/azure/postgresql/security/security-firewall-rules)
- [Container Apps health probes](https://learn.microsoft.com/azure/container-apps/health-probes)
