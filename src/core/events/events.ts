import type { DomainEvent } from "./event-bus";
import type { UserId } from "../../shared/types";

export interface UserCreated extends DomainEvent {
  readonly type: "UserCreated";
  readonly userId: UserId;
  readonly email: string;
}

export interface WhatsAppConnected extends DomainEvent {
  readonly type: "WhatsAppConnected";
  readonly phoneNumberId: string;
  readonly wabaId: string;
}

export interface WhatsAppDisconnected extends DomainEvent {
  readonly type: "WhatsAppDisconnected";
  readonly phoneNumberId: string;
}

export interface WhatsAppWebhookReceived extends DomainEvent {
  readonly type: "WhatsAppWebhookReceived";
  readonly phoneNumberId: string;
  readonly payload: unknown;
}

export interface ContactCreated extends DomainEvent {
  readonly type: "ContactCreated";
  readonly contactId: string;
}

export interface InboundMessageReceived extends DomainEvent {
  readonly type: "InboundMessageReceived";
  readonly contactId: string;
  readonly conversationId: string;
  readonly text: string;
}

export type KnownEvent =
  | UserCreated
  | WhatsAppConnected
  | WhatsAppDisconnected
  | WhatsAppWebhookReceived
  | ContactCreated
  | InboundMessageReceived;
