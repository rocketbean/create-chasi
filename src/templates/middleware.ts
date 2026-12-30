export default () => `/** Give it an alias under "middlewares" in src/config/container.ts, and use that in your routes. */
export default async (request, response, next) => {
  next();
};
`;
