import { redirect } from "@sveltejs/kit";

import { resolve } from "$app/paths";

// Old path of the MCP page, kept for bookmarks and old links from other apps.
export function load() {
  redirect(308, resolve("mcp-info/"));
}
