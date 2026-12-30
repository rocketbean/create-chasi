import type { Parts } from "../create.js";

export default ({ name }: Parts) => {
  const small = name[0]!.toLowerCase() + name.slice(1);
  return `import mongoose from "mongoose";
import Model from "../../package/statics/Model.js";

export interface ${name}Interface extends mongoose.Document {
  name: string;
}

const ${small}Schema = new mongoose.Schema<${name}Interface>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

/** In a controller: this.models.${name.toLowerCase()} */
const ${name} = Model.connect<${name}Interface>("${name.toLowerCase()}", ${small}Schema);
export type ModelType = typeof ${name};
export default ${name};
`;
};
