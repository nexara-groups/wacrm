import type {
  DomainEvent,
  EventBus,
  EventHandler,
  Unsubscribe,
} from "../../core/events";

export class InMemoryEventBus implements EventBus {
  private readonly handlers = new Map<string, Set<EventHandler>>();

  async publish<E extends DomainEvent>(event: E): Promise<void> {
    const subscribers = this.handlers.get(event.type);
    if (!subscribers || subscribers.size === 0) return;
    await Promise.all([...subscribers].map((handler) => handler(event)));
  }

  subscribe<E extends DomainEvent>(type: E["type"], handler: EventHandler<E>): Unsubscribe {
    const set = this.handlers.get(type) ?? new Set<EventHandler>();
    set.add(handler as EventHandler);
    this.handlers.set(type, set);
    return () => {
      set.delete(handler as EventHandler);
    };
  }
}
