// The five Hochfrequenz apps that offer an MCP server. Same names and order in all five
// frontends; all URLs are production URLs. infoUrl is webUrl + "/mcp-info".
//
// The Fristenkalender MCP URL is a literal on purpose (not API_BASE_URL + "/mcp"): when the
// backend host moves, this row is the only edit.
export interface McpFamilyEntry {
  slug: string;
  displayName: string;
  label: string;
  mcpUrl: string;
  webUrl: string;
  infoUrl: string;
}

// Public client id of the Auth0 application "Cursor", ADR-0030 in hf-apps-collection.
export const CURSOR_CLIENT_ID = "tpc_4u7VWpmW1MvEzjj9TcddvJ";

// Public client id of the Auth0 application "Gemini CLI", ADR-0030 in hf-apps-collection.
export const GEMINI_CLIENT_ID = "tpc_nghn67UJpqKMKyipVULuX3";
// Callback registered for the application "Gemini CLI"; Gemini CLI honours it as `redirectUri`.
export const GEMINI_REDIRECT_URI = "http://localhost:7777/oauth/callback";

export const OWN_SLUG = "fristenkalender";

export const MCP_FAMILY: McpFamilyEntry[] = [
  {
    slug: "ahb-tabellen",
    displayName: "AHB-Tabellen",
    label: "AHB-Tabellen",
    mcpUrl: "https://ahb-tabellen.hochfrequenz.app/mcp",
    webUrl: "https://ahb-tabellen.hochfrequenz.app",
    infoUrl: "https://ahb-tabellen.hochfrequenz.app/mcp-info",
  },
  {
    slug: "fristenkalender",
    displayName: "Fristenkalender",
    label: "Fristenkalender",
    mcpUrl: "https://fristenkalender-api.hochfrequenz.app/mcp",
    webUrl: "https://fristenkalender.hochfrequenz.app",
    infoUrl: "https://fristenkalender.hochfrequenz.app/mcp-info",
  },
  {
    slug: "bedingungsbaum",
    displayName: "Bedingungsbaum",
    label: "Bedingungsbaum",
    mcpUrl: "https://ahbicht.hochfrequenz.app/mcp",
    webUrl: "https://bedingungsbaum.hochfrequenz.app",
    infoUrl: "https://bedingungsbaum.hochfrequenz.app/mcp-info",
  },
  {
    slug: "ebd",
    displayName: "Entscheidungsbaumdiagramme",
    label: "EBD",
    mcpUrl: "https://ebd.hochfrequenz.app/mcp",
    webUrl: "https://ebd.hochfrequenz.app",
    infoUrl: "https://ebd.hochfrequenz.app/mcp-info",
  },
  {
    slug: "mako-prozesse",
    displayName: "MaKo-Prozesse",
    label: "MaKo-Prozesse",
    mcpUrl: "https://mako-prozesse.hochfrequenz.app/mcp",
    webUrl: "https://mako-prozesse.hochfrequenz.app",
    infoUrl: "https://mako-prozesse.hochfrequenz.app/mcp-info",
  },
];
