import type { WebSocket } from 'ws';
import type { ChatEvent } from '@fadenwerk/shared';

/**
 * In-memory pub/sub for live chat: customers listen to their own conversation, staff listen to all of them.
 * One API process is enough for this project; with several, this would sit on Postgres LISTEN/NOTIFY or Redis.
 */
export class ChatHub {
  private customers = new Map<number, Set<WebSocket>>();
  private staff = new Set<WebSocket>();

  addCustomer(conversationId: number, socket: WebSocket) {
    let set = this.customers.get(conversationId);
    if (!set) {
      set = new Set();
      this.customers.set(conversationId, set);
    }
    set.add(socket);
    socket.on('close', () => {
      set!.delete(socket);
      if (set!.size === 0) this.customers.delete(conversationId);
    });
  }

  addStaff(socket: WebSocket) {
    this.staff.add(socket);
    socket.on('close', () => this.staff.delete(socket));
  }

  toConversation(conversationId: number, event: ChatEvent) {
    this.send(this.customers.get(conversationId), event);
  }

  toStaff(event: ChatEvent) {
    this.send(this.staff, event);
  }

  /** For tests and the health of the demo: how many sockets are connected. */
  get connections() {
    return { staff: this.staff.size, customers: [...this.customers.values()].reduce((n, s) => n + s.size, 0) };
  }

  private send(sockets: Set<WebSocket> | undefined, event: ChatEvent) {
    if (!sockets) return;
    const data = JSON.stringify(event);
    for (const socket of sockets) if (socket.readyState === socket.OPEN) socket.send(data);
  }
}
