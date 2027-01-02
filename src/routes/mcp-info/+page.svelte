<script lang="ts">
  import { CodeBlock, CopyButton, Tabs } from "#lib/components/index.ts";
  import {
    CURSOR_CLIENT_ID,
    GEMINI_CLIENT_ID,
    GEMINI_REDIRECT_URI,
    MCP_FAMILY,
    OWN_SLUG,
  } from "#lib/config/mcp-family.ts";
  import { MCP_EXAMPLE_QUESTIONS } from "#lib/config/mcp-questions.ts";
  import { resolve } from "$app/paths";

  const own = MCP_FAMILY.find((entry) => entry.slug === OWN_SLUG)!;

  // Only clients verified with the real client against our Auth0 tenant are listed (ADR-0030,
  // Hochfrequenz/hf-apps-collection); one server is enough.
  // Add one only after verifying it.
  const clientTabs = [
    { id: "claude", label: "Claude" },
    { id: "claude-code", label: "Claude Code" },
    { id: "vscode", label: "VS Code" },
    { id: "opencode", label: "opencode" },
    // Codex verified on 2026-12-15 with Codex 0.177.4, Hochfrequenz/ahbicht-functions#818.
    { id: "codex", label: "Codex" },
    // Cursor: verified on 2026-12-16 with Cursor 3.35.4 against AHB-Tabellen, Hochfrequenz/hf-apps-collection#111.
    { id: "cursor", label: "Cursor" },
    // Gemini CLI: verified on 2026-12-17 with Gemini CLI 0.74.0 against AHB-Tabellen, Hochfrequenz/hf-apps-collection#110.
    { id: "gemini", label: "Gemini CLI" },
  ];

  const familyClaudeCode = MCP_FAMILY.map(
    (e) => `claude mcp add --transport http ${e.slug} ${e.mcpUrl}`,
  ).join("\n");

  const familyVscode = JSON.stringify(
    {
      servers: Object.fromEntries(
        MCP_FAMILY.map((e) => [e.slug, { type: "http", url: e.mcpUrl }]),
      ),
    },
    null,
    2,
  );

  const familyOpencode = JSON.stringify(
    {
      $schema: "https://opencode.ai/config.json",
      mcp: Object.fromEntries(
        MCP_FAMILY.map((e) => [
          e.slug,
          { type: "remote", url: e.mcpUrl, enabled: true },
        ]),
      ),
    },
    null,
    2,
  );

  const familyCodex = MCP_FAMILY.map(
    (e) => `codex mcp add ${e.slug} --url ${e.mcpUrl}`,
  ).join("\n");

  // Cursor always gets the production URLs (mcpUrl is a literal, also on stage and preview):
  // the client id is only confirmed for the production servers.
  const familyCursor = JSON.stringify(
    {
      mcpServers: Object.fromEntries(
        MCP_FAMILY.map((e) => [
          e.slug,
          { url: e.mcpUrl, auth: { CLIENT_ID: CURSOR_CLIENT_ID } },
        ]),
      ),
    },
    null,
    2,
  );

  // Like Cursor, Gemini CLI always gets the production URLs (also on stage and preview).
  const geminiOauth = {
    enabled: true,
    clientId: GEMINI_CLIENT_ID,
    redirectUri: GEMINI_REDIRECT_URI,
  };
  const familyGemini = JSON.stringify(
    {
      mcpServers: Object.fromEntries(
        MCP_FAMILY.map((e) => [
          e.slug,
          { httpUrl: e.mcpUrl, oauth: geminiOauth },
        ]),
      ),
    },
    null,
    2,
  );

  const ownClaudeCode = `claude mcp add --transport http ${own.slug} ${own.mcpUrl}`;

  const ownVscode = JSON.stringify(
    { servers: { [own.slug]: { type: "http", url: own.mcpUrl } } },
    null,
    2,
  );

  const ownOpencode = JSON.stringify(
    {
      $schema: "https://opencode.ai/config.json",
      mcp: { [own.slug]: { type: "remote", url: own.mcpUrl, enabled: true } },
    },
    null,
    2,
  );

  // Codex always gets the production URL (own.mcpUrl is a literal): its client
  // identification is tied to the exact URL string, only production URLs are registered.
  const ownCodex = `codex mcp add ${own.slug} --url ${own.mcpUrl}\ncodex mcp login ${own.slug}`;

  const ownCursor = JSON.stringify(
    {
      mcpServers: {
        [own.slug]: { url: own.mcpUrl, auth: { CLIENT_ID: CURSOR_CLIENT_ID } },
      },
    },
    null,
    2,
  );

  const ownGemini = JSON.stringify(
    {
      mcpServers: {
        [own.slug]: { httpUrl: own.mcpUrl, oauth: geminiOauth },
      },
    },
    null,
    2,
  );

  const opencodeAuth = `opencode mcp auth ${own.slug}`;

  // #1f5f55 on the card background (#D4EDE8) has a contrast of 6.0:1.
  const link = "text-[#1f5f55] font-medium underline hover:no-underline";
  const caption = "text-sm text-black/70 pb-2";
  const h2 =
    "flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase";
</script>

<!-- Container: up to 17rem (narrow screen with enlarged text) words break and there is less
  padding; see the start page. -->
<section
  class="bg-fristenkalender_primary flex-grow md:overflow-y-auto [container-type:inline-size]"
>
  <div
    class="flex justify-center px-4 py-10 [@container(max-width:17rem)]:px-2"
  >
    <div
      lang="de"
      class="rounded-3xl w-full max-w-2xl min-w-0 bg-fristenkalender_secondary p-8 md:p-12
      shadow-lg ring-1 ring-black/5 [@container(max-width:17rem)]:p-3
      [@container(max-width:17rem)]:hyphens-auto [@container(max-width:17rem)]:[overflow-wrap:anywhere]"
    >
      <h1 class="text-3xl text-black/70 pb-5">MCP-Integration</h1>

      <h2 class={h2}>Fragen</h2>
      <ul class="space-y-2 pb-8" data-testid="mcp-question-rows">
        {#each MCP_EXAMPLE_QUESTIONS as question (question)}
          <li
            class="bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 flex items-center gap-2"
          >
            <span class="flex-1 min-w-0 text-sm text-black/80">{question}</span>
            <CopyButton text={question} />
          </li>
        {/each}
      </ul>

      <h2 class={h2}>Server-Adresse</h2>
      <div class="flex items-center gap-2 pb-3">
        <code
          class="flex-1 min-w-0 break-all bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 font-mono text-xs text-black/80"
        >
          {own.mcpUrl}
        </code>
        <CopyButton text={own.mcpUrl} />
      </div>
      <p class="text-black/70 text-sm pb-8">
        Beim ersten Verbinden öffnet sich eine Anmeldung mit deinem Konto für
        diese App.
      </p>

      <h2 class={h2}>Einrichtung</h2>
      <div class="pb-8 text-black/70">
        <Tabs tabs={clientTabs} id="setup" label="Einrichtung" let:active>
          {#if active === "claude"}
            <p class={caption}>
              In Claude (claude.ai oder Claude Desktop) unter Einstellungen →
              Konnektoren einen benutzerdefinierten Konnektor hinzufügen und
              diese Adresse eintragen:
            </p>
            <div class="flex items-center gap-2">
              <code
                class="flex-1 min-w-0 break-all bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 font-mono text-xs text-black/80"
              >
                {own.mcpUrl}
              </code>
              <CopyButton text={own.mcpUrl} />
            </div>
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "claude-code"}
            <CodeBlock text={ownClaudeCode} />
            <p class="text-sm pt-2">
              Danach im Claude-Prompt <code class="font-mono">/mcp</code> öffnen und
              „Authenticate“ wählen (öffnet das Login-Fenster).
            </p>
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://code.claude.com/docs/en/mcp"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "vscode"}
            <p class={caption}>
              In <code class="font-mono">.vscode/mcp.json</code> eintragen:
            </p>
            <CodeBlock text={ownVscode} />
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://code.visualstudio.com/docs/copilot/chat/mcp-servers"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "opencode"}
            <p class={caption}>
              In deine <code class="font-mono">opencode.json</code> eintragen
              (Repo-Root oder global unter
              <code class="font-mono">~/.config/opencode/opencode.json</code>):
            </p>
            <CodeBlock text={ownOpencode} />
            <p class="text-sm pt-2 pb-2">Danach einmalig anmelden:</p>
            <CodeBlock text={opencodeAuth} />
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://opencode.ai/docs/mcp-servers/"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "codex"}
            <CodeBlock text={ownCodex} />
            <p class="text-sm pt-2">
              Die Adresse genau so eintragen, wie sie angezeigt wird, ohne
              abschließenden Schrägstrich, weil Codex daraus seine
              Client-Kennung ableitet.
            </p>
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://developers.openai.com/codex/mcp"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "cursor"}
            <p class={caption}>
              In <code class="font-mono">~/.cursor/mcp.json</code> eintragen:
            </p>
            <CodeBlock text={ownCursor} />
            <p class="text-sm pt-2">
              Danach in den Cursor-Einstellungen unter MCP anmelden. Meldet der
              Chat trotzdem, dass die Anmeldung fehlt, dort noch einmal
              anmelden. Die Konfiguration verbindet Cursor mit dem
              Produktivserver.
            </p>
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://cursor.com/docs/mcp"
              >
                Anleitung
              </a>
            </p>
          {:else if active === "gemini"}
            <p class={caption}>
              In <code class="font-mono">~/.gemini/settings.json</code> eintragen:
            </p>
            <CodeBlock text={ownGemini} />
            <p class="text-sm pt-2">
              Die Konfiguration verbindet Gemini CLI mit dem Produktivserver.
              Danach in Gemini CLI mit
              <code class="font-mono">/mcp auth {own.slug}</code> anmelden. Der
              Login muss innerhalb von 5 Minuten abgeschlossen sein. Zeigt
              Gemini CLI den Server als „Disabled“, kann das daran liegen, dass
              der aktuelle Ordner nicht als vertrauenswürdig gilt: Gemini CLI
              dann in einem vertrauenswürdigen Ordner starten. Mit
              <code class="font-mono">/permissions</code> nur Ordner freigeben, deren
              Inhalt und Konfiguration bekannt sind.
            </p>
            <p class="pt-3 text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://geminicli.com/docs/tools/mcp-server/"
              >
                Anleitung
              </a>
            </p>
          {/if}
        </Tabs>
      </div>

      <h2 class={h2}>Alle fünf</h2>
      <div class="pb-8 text-black/70">
        <Tabs tabs={clientTabs} id="family" label="Alle fünf" let:active>
          {#if active === "claude"}
            <ul class="space-y-2" data-testid="mcp-claude-rows">
              {#each MCP_FAMILY as entry (entry.slug)}
                <li
                  class="bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2"
                >
                  <div class="text-sm font-medium">{entry.displayName}</div>
                  <div class="flex items-center gap-2 pt-1">
                    <code
                      class="flex-1 min-w-0 break-all font-mono text-xs text-black/80"
                    >
                      {entry.mcpUrl}
                    </code>
                    <CopyButton text={entry.mcpUrl} />
                  </div>
                </li>
              {/each}
            </ul>
          {:else if active === "claude-code"}
            <CodeBlock text={familyClaudeCode} />
          {:else if active === "vscode"}
            <p class={caption}>
              <code class="font-mono">.vscode/mcp.json</code>
            </p>
            <CodeBlock text={familyVscode} />
          {:else if active === "opencode"}
            <p class={caption}><code class="font-mono">opencode.json</code></p>
            <CodeBlock text={familyOpencode} />
          {:else if active === "codex"}
            <CodeBlock text={familyCodex} />
          {:else if active === "cursor"}
            <p class={caption}>
              <code class="font-mono">~/.cursor/mcp.json</code> für die fünf Produktivserver.
            </p>
            <CodeBlock text={familyCursor} />
          {:else if active === "gemini"}
            <p class={caption}>
              <code class="font-mono">~/.gemini/settings.json</code> für die fünf
              Produktivserver.
            </p>
            <CodeBlock text={familyGemini} />
          {/if}
        </Tabs>
      </div>

      <p class="text-black/70 text-sm" data-testid="mcp-family-row">
        {#each MCP_FAMILY as entry, i (entry.slug)}
          {#if i > 0}{" · "}{/if}
          {#if entry.slug === OWN_SLUG}
            <span aria-current="page" class="font-medium">{entry.label}</span>
          {:else}
            <a
              class="hover:underline"
              href={entry.infoUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {entry.label}
            </a>
          {/if}
        {/each}
      </p>

      <div
        class="mt-6 pt-5 border-t-2 border-dashed border-fristenkalender_tone"
      >
        <a
          href={resolve("/")}
          class="text-black/70 hover:underline inline-flex items-center gap-1"
        >
          ← Zurück zur Startseite
        </a>
      </div>
    </div>
  </div>
</section>
