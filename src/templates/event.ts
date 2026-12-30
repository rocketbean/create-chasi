import type { Parts } from "../create.js";

export default ({ name, up }: Parts) => `import Event, { EventInterface } from "${up}package/Observer/Event.js";

/** Give it an alias under "events" in src/config/observer.ts. Before that, it can't be emitted. */
export default class ${name} extends Event implements EventInterface {
  /**
   * Checks the parameters that were given to emit().
   * Always call next() when they are fine, or fire() does not run.
   */
  async validate(params, next) {
    next();
  }

  /** Runs when the event is emitted, with the parameters that were given to emit(). */
  async fire(params) {}
}
`;
