import type { Parts } from "../create.js";

export default ({ name, base, up }: Parts) => `import Controller from "${up}package/statics/Controller.js";

export default class ${name} extends Controller {
  /** Makes a new ${base}. */
  async create(request, response) {}

  /** Gives one ${base}. */
  async index(request, response) {}

  /** Gives a list of ${base}. */
  async list(request, response) {}

  /** Changes a ${base}. */
  async update(request, response) {}

  /** Deletes a ${base}. */
  async delete(request, response) {}
}
`;
