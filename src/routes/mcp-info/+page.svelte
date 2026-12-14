<script lang="ts">
  import { base } from "$app/paths";
  import { CopyButton, Tabs } from "$lib/components";
  import { MCP_FAMILY, OWN_SLUG } from "$lib/config/mcp-family";

  const own = MCP_FAMILY.find((entry) => entry.slug === OWN_SLUG)!;

  // Only clients verified against this server are listed here. Verification of further
  // clients is tracked in Hochfrequenz/hf-apps-collection#72; add none without it.
  const clientTabs = [
    { id: "claude", label: "Claude" },
    { id: "claude-code", label: "Claude Code" },
    { id: "vscode", label: "VS Code" },
    { id: "opencode", label: "opencode" },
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

  const opencodeAuth = `opencode mcp auth ${own.slug}`;

  const link = "text-fristenkalender_tone font-medium hover:underline";
  const pre =
    "overflow-x-auto bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 font-mono text-xs text-black/80";
</script>

<section class="bg-fristenkalender_primary flex-grow overflow-y-auto">
  <div class="flex justify-center px-4 py-10">
    <div
      class="rounded-3xl w-full max-w-2xl bg-fristenkalender_secondary p-8 md:p-12
      shadow-lg ring-1 ring-black/5"
    >
      <h1 class="text-3xl text-black/70 pb-5">MCP</h1>

      <h2
        class="flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase"
      >
        Server-Adresse
      </h2>
      <div class="flex items-center gap-2 pb-3">
        <code
          class="flex-1 min-w-0 break-all bg-white/60 border border-fristenkalender_tone rounded-lg px-3 py-2 font-mono text-xs text-black/80"
          >{own.mcpUrl}</code
        >
        <CopyButton text={own.mcpUrl} />
      </div>
      <p class="text-black/70 text-sm pb-8">
        Beim ersten Verbinden öffnet sich eine Anmeldung mit deinem Konto für
        diese App.
      </p>

      <h2
        class="flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase"
      >
        Alle fünf
      </h2>
      <div class="pb-8 text-black/70">
        <Tabs tabs={clientTabs} id="family" let:active>
          {#if active === "claude"}
            <p class="text-sm pb-3">Als Custom Connectors hinzufügen:</p>
            <ul class="space-y-2 text-sm">
              {#each MCP_FAMILY as entry (entry.slug)}
                <li>
                  <span class="font-medium">{entry.displayName}</span><br />
                  <code class="font-mono text-xs break-all">{entry.mcpUrl}</code
                  >
                </li>
              {/each}
            </ul>
          {:else if active === "claude-code"}
            <pre class={pre}><code>{familyClaudeCode}</code></pre>
          {:else if active === "vscode"}
            <pre class={pre}><code>{familyVscode}</code></pre>
          {:else if active === "opencode"}
            <pre class={pre}><code>{familyOpencode}</code></pre>
          {/if}
        </Tabs>
      </div>

      <h2
        class="flex text-lg border-b-2 border-fristenkalender_tone text-black/70 pb-3 mb-5 uppercase"
      >
        Einrichtung
      </h2>
      <div class="pb-8 text-black/70">
        <Tabs tabs={clientTabs} id="setup" let:active>
          {#if active === "claude"}
            <p class="text-sm">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://modelcontextprotocol.io/docs/tutorials/use-remote-mcp-server"
                >Claude ↗</a
              >
              (claude.ai &amp; Claude Desktop – „Custom Connectors“)
            </p>
          {:else if active === "claude-code"}
            <p class="pb-2">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://code.claude.com/docs/en/mcp"
                >Claude Code (Terminal) ↗</a
              >
            </p>
            <pre class={pre}><code>{ownClaudeCode}</code></pre>
            <p class="text-sm pt-2">
              Öffne danach im Claude-Prompt <code class="font-mono">/mcp</code>
              und wähle „Authenticate“.
            </p>
          {:else if active === "vscode"}
            <p class="pb-2">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://code.visualstudio.com/docs/copilot/chat/mcp-servers"
                >GitHub Copilot in VS Code ↗</a
              >
            </p>
            <p class="text-sm pb-2">
              Trage in <code class="font-mono">.vscode/mcp.json</code> ein:
            </p>
            <pre class={pre}><code>{ownVscode}</code></pre>
          {:else if active === "opencode"}
            <p class="pb-2">
              <a
                class={link}
                target="_blank"
                rel="noopener noreferrer"
                href="https://opencode.ai/docs/mcp-servers/">opencode ↗</a
              >
            </p>
            <p class="text-sm pb-2">
              Trage in deine <code class="font-mono">opencode.json</code> ein
              (Repo-Root oder global unter
              <code class="font-mono">~/.config/opencode/opencode.json</code>):
            </p>
            <pre class={pre}><code>{ownOpencode}</code></pre>
            <p class="text-sm py-2">Melde dich danach einmalig an:</p>
            <pre class={pre}><code>{opencodeAuth}</code></pre>
          {/if}
        </Tabs>
      </div>

      <p class="text-black/70 text-sm">
        {#each MCP_FAMILY as entry, i (entry.slug)}
          {#if i > 0}{" · "}{/if}
          {#if entry.slug === OWN_SLUG}
            <span aria-current="page" class="font-medium">{entry.label}</span>
          {:else}
            <a
              class="hover:underline"
              href={entry.infoUrl}
              target="_blank"
              rel="noopener noreferrer">{entry.label}</a
            >
          {/if}
        {/each}
      </p>

      <div
        class="mt-6 pt-5 border-t-2 border-dashed border-fristenkalender_tone"
      >
        <a
          href="{base}/"
          class="text-black/70 hover:underline inline-flex items-center gap-1"
          >← Zurück zur Startseite</a
        >
      </div>
    </div>
  </div>
</section>
