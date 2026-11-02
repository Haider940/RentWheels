import { mutate, type State, type Role } from './domain.js';
/** Facade: one entry point coordinates the rental domain for HTTP callers. */
export class BookingFacade {
  execute(state: State, action: string, payload: unknown, role: Role, userId: string) {
    return mutate(state, action, payload, role, userId);
  }
}
