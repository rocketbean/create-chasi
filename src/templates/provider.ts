import type { Parts } from "../create.js";

export default ({ name, up }: Parts) => `import { ServiceProviderInterface } from "${up}package/framework/Interfaces.js";
import Provider from "${up}package/framework/Services/Provider.js";

/** Add it under "ServiceBootstrap" in src/config/container.ts, so that Chasi starts it. */
export default class ${name} extends Provider implements ServiceProviderInterface {
  /** Runs when Chasi starts. */
  async boot() {}

  /** Runs just before the server listens. */
  async beforeServerBoot() {}
}
`;
