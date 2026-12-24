import { AppError } from "../shared/errors";
import type { AuthProvider } from "./auth";
import { JwtAuthProvider } from "./auth/providers/jwt-auth-provider";
import type { AtomicBatchDatabaseProvider, DatabaseProvider } from "./database";
import { D1DatabaseProvider, type D1DatabaseBinding } from "./database/providers/d1-database-provider";
import type { EventBus } from "./events";
import type { WhatsAppWebhookReceived } from "./events/events";
import type { PlatformProvider } from "./platform";
import {
  CloudflarePlatformProvider,
  type CloudflareBindings,
} from "./platform/providers/cloudflare-platform-provider";
import { MemoryPlatformProvider } from "./platform/providers/memory-platform-provider";
import { PermissionService } from "./rbac";
import type { StorageProvider } from "./storage";
import { MemoryStorageProvider } from "./storage/providers/memory-storage-provider";
import { R2StorageProvider, type R2BucketBinding } from "./storage/providers/r2-storage-provider";
import { InMemoryEventBus } from "../infrastructure/events/in-memory-event-bus";
import { SqlInvitationRepository } from "../infrastructure/repositories/sql-invitation-repository";
import { SqlUserAuthRepository } from "../infrastructure/repositories/sql-user-auth-repository";
import { decryptSecret, encryptSecret } from "../infrastructure/crypto/token-encryption";
import type { UserAuthRepository } from "./auth/user-auth-repository.interface";
import type { InvitationRepository } from "./auth/invitation-repository.interface";
import { MetaGraphHttpClient } from "../modules/whatsapp-onboarding/infrastructure/meta-graph-http-client";
import { SqlWabaConnectionRepository } from "../modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { SqlWhatsAppBusinessProfileRepository } from "../modules/whatsapp-onboarding/infrastructure/sql-business-profile-repository";
import { WhatsappOnboardingService } from "../modules/whatsapp-onboarding/application/whatsapp-onboarding-service";
import { WhatsAppWebhookService } from "../modules/whatsapp-onboarding/application/webhook-service";
import type { MetaGraphClient } from "../modules/whatsapp-onboarding/domain/meta-graph-client";
import { SqlContactsRepository } from "../modules/contacts/infrastructure/sql-contacts-repository";
import { ContactsService } from "../modules/contacts/application/contacts-service";
import { SqlTemplatesRepository } from "../modules/templates/infrastructure/sql-templates-repository";
import { MetaTemplateHttpClient } from "../modules/templates/infrastructure/meta-template-http-client";
import { TemplatesService } from "../modules/templates/application/templates-service";
import type { MetaTemplateClient } from "../modules/templates/domain/types";
import { SqlInboxRepository } from "../modules/inbox/infrastructure/sql-inbox-repository";
import { MetaMessagingHttpClient } from "../modules/inbox/infrastructure/meta-messaging-http-client";
import { InboxService } from "../modules/inbox/application/inbox-service";
import { WhatsAppDispatchService } from "../modules/inbox/application/whatsapp-dispatch-service";
import { WebhookIngestionService } from "../modules/inbox/application/webhook-ingestion-service";
import type { MetaMessagingClient } from "../modules/inbox/domain/types";
import { SqlDealsRepository } from "../modules/deals/infrastructure/sql-deals-repository";
import { DealsService } from "../modules/deals/application/deals-service";
import { SqlDashboardRepository } from "../modules/dashboard/infrastructure/sql-dashboard-repository";
import { DashboardService } from "../modules/dashboard/application/dashboard-service";
import { SqlBillingRepository } from "../modules/billing/infrastructure/sql-billing-repository";
import { BillingService } from "../modules/billing/application/billing-service";
import { SqlBroadcastsRepository } from "../modules/broadcasts/infrastructure/sql-broadcasts-repository";
import { BroadcastsService } from "../modules/broadcasts/application/broadcasts-service";
import { SqlAutomationsRepository } from "../modules/automations/infrastructure/sql-automations-repository";
import { AutomationsService } from "../modules/automations/application/automations-service";
import { SqlAiRepository } from "../modules/ai-agent/infrastructure/sql-ai-repository";
import { AiAgentService } from "../modules/ai-agent/application/ai-agent-service";
import { SqlPublicApiRepository } from "../modules/public-api/infrastructure/sql-public-api-repository";
import { PublicApiService } from "../modules/public-api/application/public-api-service";
import { RateLimiter } from "./security/rate-limiter";
import { SignupService } from "../modules/auth/application/signup-service";
import { SqlTeamRepository } from "../modules/team/infrastructure/sql-team-repository";
import { TeamService } from "../modules/team/application/team-service";
import type { ContactCreated, InboundMessageReceived } from "./events/events";
import { webhookHasInboundMessages } from "../modules/inbox/domain/meta-status-error";

export interface Repositories {
  readonly users: UserAuthRepository;
  readonly invitations: InvitationRepository;
  readonly wabaConnections: SqlWabaConnectionRepository;
  readonly businessProfiles: SqlWhatsAppBusinessProfileRepository;
  readonly contacts: SqlContactsRepository;
  readonly templates: SqlTemplatesRepository;
  readonly inbox: SqlInboxRepository;
  readonly deals: SqlDealsRepository;
}

export interface Services {
  readonly platform: PlatformProvider;
  readonly database: DatabaseProvider;
  readonly auth: AuthProvider;
  readonly jwt: JwtAuthProvider;
  readonly permissions: PermissionService;
  readonly repositories: Repositories;
  readonly events: EventBus;
  readonly storage: StorageProvider;
  readonly whatsappOnboarding: WhatsappOnboardingService;
  readonly whatsappWebhook: WhatsAppWebhookService;
  readonly contacts: ContactsService;
  readonly templates: TemplatesService;
  readonly inbox: InboxService;
  readonly dispatch: WhatsAppDispatchService;
  readonly deals: DealsService;
  readonly dashboard: DashboardService;
  readonly billing: BillingService;
  readonly broadcasts: BroadcastsService;
  readonly automations: AutomationsService;
  readonly ai: AiAgentService;
  readonly publicApi: PublicApiService;
  readonly rateLimiter: RateLimiter;
  readonly signup: SignupService;
  readonly team: TeamService;
}

export interface CreateServicesOptions {
  readonly database?: AtomicBatchDatabaseProvider;
  readonly platform?: PlatformProvider;
  readonly storage?: StorageProvider;
  readonly meta?: MetaGraphClient;
  readonly metaTemplates?: MetaTemplateClient;
  readonly metaMessaging?: MetaMessagingClient;
  readonly aiProviderFactory?: (provider: string) => import("../modules/ai-agent/domain/types").AiProvider;
}

export function createServices(
  env: CloudflareBindings,
  options: CreateServicesOptions = {},
): Services {
  const platform = options.platform ?? createPlatformProvider(env);
  const permissions = new PermissionService();
  const database = options.database ?? createDatabaseProvider(platform, env);
  if (!isAtomicBatchDatabaseProvider(database)) {
    throw AppError.provider("JWT auth requires a database provider with atomic batch support");
  }

  const users = new SqlUserAuthRepository(database);
  const invitations = new SqlInvitationRepository(database);
  const wabaConnections = new SqlWabaConnectionRepository(database);
  const businessProfiles = new SqlWhatsAppBusinessProfileRepository(database);
  const contactsRepo = new SqlContactsRepository(database);
  const templatesRepo = new SqlTemplatesRepository(database);
  const inboxRepo = new SqlInboxRepository(database);
  const dealsRepo = new SqlDealsRepository(database);
  const dashboardRepo = new SqlDashboardRepository(database);
  const billingRepo = new SqlBillingRepository(database);
  const broadcastsRepo = new SqlBroadcastsRepository(database);
  const automationsRepo = new SqlAutomationsRepository(database);
  const aiRepo = new SqlAiRepository(database);
  const publicApiRepo = new SqlPublicApiRepository(database);

  const jwt = new JwtAuthProvider(
    {
      secret: platform.requireEnv("AUTH_SECRET"),
      issuer: platform.getEnv("AUTH_ISSUER") ?? "nexara-wacrm",
      audience: platform.getEnv("AUTH_AUDIENCE") ?? "nexara-wacrm",
      passwordCost: platform.getEnv("APP_ENV") === "test" ? 4 : 12,
    },
    users,
    permissions,
  );

  const storage = options.storage ?? createStorageProvider(platform, env);
  const encryptionKey = platform.getEnv("ENCRYPTION_KEY") ?? "";
  const crypto = {
    encrypt: (plaintext: string) => encryptSecret(plaintext, encryptionKey),
    decrypt: (payload: string) => decryptSecret(payload, encryptionKey),
  };
  const appId = platform.getEnv("META_APP_ID") ?? platform.getEnv("NEXT_PUBLIC_META_APP_ID") ?? "";
  const meta =
    options.meta ??
    new MetaGraphHttpClient(appId, platform.getEnv("META_APP_SECRET") ?? "");
  const metaTemplates = options.metaTemplates ?? new MetaTemplateHttpClient(appId);
  const metaMessaging = options.metaMessaging ?? new MetaMessagingHttpClient();

  const events: EventBus = new InMemoryEventBus();
  const billing = new BillingService(billingRepo, permissions, platform);
  const contacts = new ContactsService(contactsRepo, permissions, events);
  const templates = new TemplatesService(templatesRepo, wabaConnections, metaTemplates, permissions, crypto);
  const dispatch = new WhatsAppDispatchService(
    inboxRepo,
    wabaConnections,
    metaMessaging,
    permissions,
    crypto,
    storage,
    billing,
  );
  const inbox = new InboxService(inboxRepo, permissions, dispatch, contactsRepo);
  const deals = new DealsService(dealsRepo, permissions);
  const dashboard = new DashboardService(dashboardRepo, permissions);
  const broadcasts = new BroadcastsService(
    broadcastsRepo,
    wabaConnections,
    metaMessaging,
    permissions,
    platform,
    crypto,
    billing,
  );
  const ai = new AiAgentService(aiRepo, permissions, platform, options.aiProviderFactory);
  const publicApi = new PublicApiService(publicApiRepo, permissions, contacts, inbox, dispatch, crypto);
  const automations = new AutomationsService(
    automationsRepo,
    permissions,
    contactsRepo,
    dealsRepo,
    inboxRepo,
    dispatch,
    publicApi,
  );
  const rateLimiter = new RateLimiter(platform);
  const signup = new SignupService(users, jwt, platform);
  const team = new TeamService(new SqlTeamRepository(database), users, invitations, jwt, permissions);
  const ingestion = new WebhookIngestionService(
    inboxRepo,
    contactsRepo,
    wabaConnections,
    templates,
    broadcasts,
    metaMessaging,
    crypto,
    storage,
  );

  events.subscribe<WhatsAppWebhookReceived>("WhatsAppWebhookReceived", async (event) => {
    if (!event.tenantId) return;
    await ingestion.ingest(event.tenantId, event.payload);
    if (!webhookHasInboundMessages(event.payload)) return;
    const conversations = await inboxRepo.listConversations({ tenantId: event.tenantId }, "all", "system");
    const latest = conversations[0];
    if (latest?.lastMessageText) {
      await events.publish({
        type: "InboundMessageReceived",
        occurredAt: Date.now(),
        tenantId: event.tenantId,
        contactId: latest.contactId,
        conversationId: latest.id,
        text: latest.lastMessageText,
      });
    }
  });
  events.subscribe<ContactCreated>("ContactCreated", async (event) => {
    if (event.tenantId) {
      await automations.handleEvent(event.tenantId, "contact_created", { contactId: event.contactId });
    }
  });
  events.subscribe<InboundMessageReceived>("InboundMessageReceived", async (event) => {
    if (!event.tenantId) return;
    await automations.handleEvent(event.tenantId, "inbound_message", {
      contactId: event.contactId,
      conversationId: event.conversationId,
      text: event.text,
    });
    await automations.handleEvent(event.tenantId, "keyword_match", {
      contactId: event.contactId,
      conversationId: event.conversationId,
      text: event.text,
    });
    const reply = await ai.maybeAutoReply(event.tenantId, event.text);
    if (reply) {
      await dispatch.sendText(
        {
          requestId: "ai",
          accessToken: "ai",
          user: { userId: "ai", tenantId: event.tenantId, email: "ai@nexara.local", role: "admin" },
          tenant: { tenantId: event.tenantId },
        },
        event.conversationId,
        reply,
      );
    }
    await publicApi.deliverEvent(event.tenantId, "message.inbound", event);
  });

  const whatsappOnboarding = new WhatsappOnboardingService(
    wabaConnections,
    businessProfiles,
    meta,
    permissions,
    events,
    crypto,
    storage,
  );
  const whatsappWebhook = new WhatsAppWebhookService(wabaConnections, events, platform);

  return {
    platform,
    database,
    auth: jwt,
    jwt,
    permissions,
    repositories: {
      users,
      invitations,
      wabaConnections,
      businessProfiles,
      contacts: contactsRepo,
      templates: templatesRepo,
      inbox: inboxRepo,
      deals: dealsRepo,
    },
    events,
    storage,
    whatsappOnboarding,
    whatsappWebhook,
    contacts,
    templates,
    inbox,
    dispatch,
    deals,
    dashboard,
    billing,
    broadcasts,
    automations,
    ai,
    publicApi,
    rateLimiter,
    signup,
    team,
  };
}

function createPlatformProvider(env: CloudflareBindings): PlatformProvider {
  const which = (typeof env.PLATFORM_PROVIDER === "string" ? env.PLATFORM_PROVIDER : "cloudflare").toLowerCase();
  switch (which) {
    case "cloudflare":
      return new CloudflarePlatformProvider(env);
    case "memory":
      return new MemoryPlatformProvider(
        Object.fromEntries(
          Object.entries(env).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        ),
      );
    default:
      throw AppError.platform(`Unsupported PLATFORM_PROVIDER: ${which}`);
  }
}

function createDatabaseProvider(
  platform: PlatformProvider,
  env: CloudflareBindings,
): DatabaseProvider {
  const which = (platform.getEnv("DATABASE_PROVIDER") ?? "d1").toLowerCase();
  switch (which) {
    case "d1": {
      if (!env.DB) throw AppError.platform("Missing required D1 binding: DB");
      return new D1DatabaseProvider({ db: env.DB as D1DatabaseBinding });
    }
    default:
      throw AppError.database(`Unsupported DATABASE_PROVIDER: ${which}`);
  }
}

function isAtomicBatchDatabaseProvider(
  database: DatabaseProvider,
): database is AtomicBatchDatabaseProvider {
  return "batch" in database && typeof database.batch === "function";
}

function createStorageProvider(
  platform: PlatformProvider,
  env: CloudflareBindings,
): StorageProvider {
  const which = (platform.getEnv("STORAGE_PROVIDER") ?? (env.MEDIA_BUCKET ? "r2" : "memory")).toLowerCase();
  switch (which) {
    case "r2": {
      if (!env.MEDIA_BUCKET) throw AppError.platform("Missing required R2 binding: MEDIA_BUCKET");
      return new R2StorageProvider({
        bucket: env.MEDIA_BUCKET as R2BucketBinding,
        publicOrigin: platform.getEnv("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000",
      });
    }
    case "memory":
      return new MemoryStorageProvider();
    default:
      throw AppError.provider(`Unsupported STORAGE_PROVIDER: ${which}`);
  }
}
