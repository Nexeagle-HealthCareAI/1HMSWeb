// Browser-only mock switch for the Doc Board redesign.
// When VITE_USE_DOCBOARD_MOCK=true, screens whose server data does not exist yet use fake data
// generated in the browser. Nothing is sent to the server. Same pattern as healthWikiApi.ts.
// What the real API must provide is written in docs/docboard/backend-needs.md.
export const USE_DOCBOARD_MOCK = import.meta.env.VITE_USE_DOCBOARD_MOCK === 'true';
