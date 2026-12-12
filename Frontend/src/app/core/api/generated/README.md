# Clients générés (OpenAPI)

Ce dossier reçoit les clients TypeScript générés par `openapi-generator-cli`
(`npm run api:property`, `api:policy`, `api:pricing`, `api:claims`, `api:risk`).

- Ne modifiez jamais ces fichiers à la main : relancez la génération.
- Ils sont exclus d'ESLint et de Prettier.
- Les composants ne les utilisent pas directement : une classe `HttpXxxApi extends XxxApi`
  (dans `core/api/`) fait le lien, puis elle est branchée dans `api.providers.ts`.
