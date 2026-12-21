import type { TenantId } from "../../shared/types";

export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: number;
  readonly tenantId?: TenantId;
}

export type EventHandler<E extends DomainEvent = DomainEvent> = (
  event: E,
) => void | Promise<void>;

export type Unsubscribe = () => void;

export interface EventBus {
  publish<E extends DomainEvent>(event: E): Promise<void>;
  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): Unsubscribe;
}
