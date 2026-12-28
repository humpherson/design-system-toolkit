# Figma design-system toolkit

A configuration-first skeleton for a native Figma design-system library. This is a bootstrap and observation tool, not a complete production-grade reconciliation engine.

## Architecture

```
config/system.json (desired) ── validate ── generate Plugin API scripts
                                             │
                                   remote Figma MCP / use_figma
                                             │
                               native Figma editor objects
                                             │
                                      pull / inventory
                                             │
                  raw snapshot + normalized observed tokens/styles
                                             │
                              Git diff / human review / PR
```

Keep desired config, actual observations and mapping identities separate:
- **Desired**: config/system.json defines stable IDs, aliases, mode names, role names, typography, spacing, grid, elevation, component axes and patterns.
- **Observed**: snapshots/*.json is generated from actual editor properties, not the input config echoed back. The full snapshot preserves Figma IDs, component trees, variants, layout, styles, variable bindings and mode values. The companion .tokens.json is name-based to make token diffs more portable. Snapshots may contain text from Figma: keep the repository private where appropriate.
- **Identity**: out/build-map.json records the current file's generated page and component IDs. Commit a reviewed copy under snapshots/ when useful. Figma IDs are file-specific.
- **Code linking**: config/code-map.json is a placeholder registry keyed by stable component IDs; no framework or production codebase assumed.

## Setup

Node.js 22+ and npm. Run from this folder.

```sh
npm install
npm test
npm run ds -- validate
npm run ds -- emit
```

The local commands above (except the dependency installation) are dependency-free. They can be used before connecting to Figma.

Use a new, blank **Figma Design** file to test. Figma's current remote MCP supports native write operations through use_figma; it needs a supported client, suitable plan and edit access. Light/dark collections require multiple variable modes on your plan. A local desktop-only MCP server does not expose this write tool.

### A. Signed-in MCP client (recommended for first run)

Install Figma's MCP integration in the client you use (Figma's official guide explains setup), connect to https://mcp.figma.com/mcp, and authenticate via its Figma OAuth flow. Install/load the current official figma-use skill and its reference guidance. This is important: tool schema and constraints can change.

1. Run `npm run ds -- emit` to create out/bootstrap-jobs.json.
2. In the signed-in MCP client, follow RUN_WITH_AGENT.md. Give it the target Figma Design URL and repo path. The generated scripts use top-level await and return for use_figma. They are not meant to run directly with Node.
3. Review the initial output. Execute component jobs using the returned page IDs, then pattern and guidelines jobs using the returned component IDs.
4. Pull actual observations into Git. The agent can execute inventory.js and detail.js, or use the direct runner once authorized.

### B. Direct CLI using the MCP SDK

This path is a starter adapter, not a managed Figma login system. It requires an already-authorized, unexpired access token accepted by the remote MCP server. Do not assume a regular Figma REST personal access token is a valid MCP bearer. Obtain the token using your approved OAuth client/flow. Do not copy session cookies or commit tokens. Some environments only expose authenticated MCP tools through an agent; if the remote server rejects this client, use A rather than bypassing its authentication.

```sh
# Inject FIGMA_MCP_ACCESS_TOKEN using your approved secret manager / environment.
npm run ds -- discover
npm run ds -- build --file "https://www.figma.com/design/YOUR_FILE_KEY/YourFile" --apply
npm run ds -- pull --file YOUR_FILE_KEY --snapshot snapshots/figma.json
```

The adapter discovers tool schemas at runtime, requires use_figma's fileKey and code fields, creates a session if available, passes the skillNames parameter when supported, and fails closed on unknown required schema fields or unexpected response envelopes. The remote server can require additional client capabilities, version headers, OAuth registration or resource permissions. An optional FIGMA_MCP_PLUGIN_BUNDLE header may be set to the currently documented official bundle if your integration requires it (do not hardcode stale values). The runner does not implement OAuth client registration/refresh or automated MCP skill installation. Load the current figma-use skill and inspect tool schemas before executing writes. SDK networking has not been integration-tested against Figma.

The target file must exist already (create it in Figma or use create_new_file through a signed-in agent). Never use an important library as the first run.

## Build stages

1. Inspect file page inventory.
2. Create missing local primitive and semantic collections; semantic Light and Dark values alias primitives. Create missing text, effect and grid styles.
3. Create namespaced pages.
4. Place a light/dark reference board and type specimens.
5. Create native components or component sets, with Auto Layout, variant axes and semantic paint/spacing bindings where applicable.
6. Assemble five template frames from real component instances.
7. Add guideline notes.

Config stats: see the actual JSON for inventory; 23 component families, 5 starter patterns, 9 text styles, 3 grid styles and 2 elevation styles. Base color ramps include neutral, brand, success, warning, and danger. Brand styling is intentionally generic, based on Inter, 4px spacing and a blue primary palette.

### Safety and repeatability

- Build is **create missing only**, with explicit --apply. Existing variables, styles and named top-level components are preserved, including designer edits. Changing system.json and running build does NOT update existing definitions.
- This is a namespaced bootstrap, not an ownership/authentication mechanism. Duplicate names and incompatible object types fail closed in major stages; do not reuse the namespace if it belongs to another library.
- If execution fails midway, inspect Figma and the returned IDs before retrying. Figma edits are not transactions. A partial batch may leave orphan nodes or partial definitions; don't blindly rerun. Review all IDs and visually inspect the file. Rebuild in a disposable file if necessary.
- No operation deletes or publishes library objects, adds Code Connect mappings, or promotes a snapshot to desired configuration. Keep Figma version history or branch where supported.
- No attempt to mirror responsive breakpoint modes as native variables. Grid styles provide desktop/tablet/mobile column specifications; test responsive behavior in code.

### Skeleton scope and intentional limitations

| Area | Included | Next refinement |
|---|---|---|
| Foundations | Primitive/semantic vars, light/dark aliases, role type styles, spacing, radius, strokes, elevation and grids | Component-specific tokens, typography variables, variable scopes refinement, brand audit |
| Controls | Buttons, input, textarea, checkbox, radio, switch, links, badges, tags, avatars, loaders, progress | Text/boolean/instance swap properties, real editable labels, error/help slots, accessibility and interaction QA |
| Assets | Icon glyph placeholders, media frame | Replace glyphs with licensed/original vector icons on a 24px grid; add media slots |
| Composites | Card, menu, modal, alert, snackbar, breadcrumb, tabs, navigation, table | Compose all children from reusable atoms, real data cells, status, variants, layout and interaction rules |
| Patterns | Form, page header, empty/loading, dashboard | Full screens, breakpoint behavior, validation/prototyping |
| Handoff | Guideline frame and mapping registry | Code Connect, token code syntax, docs per component, candidate matching and implementation generation |

Components are basic static visual scaffolds, not final UI. Hover/focus/error/disabled variants are visual variants, not interactive prototypes. Some variant/size distinctions are approximate; singleton assets are components. The initial progress control and selection marks are schematic. Composites contain editable basic structure, not consistently nested controls. Text style bindings cover most component labels; certain glyph sizes are local overrides. The full WCAG contrast audit and keyboard/screen-reader interaction are future work; validation currently checks 20 specific text/background pairs at 4.5:1.

## Pull + change tracking

```sh
npm run ds -- pull --file YOUR_FILE_KEY --snapshot snapshots/figma.json
git add snapshots/figma.json snapshots/figma.tokens.json
git commit -m "Capture Figma library baseline"
# After changes; save to a different path for comparison
npm run ds -- pull --file YOUR_FILE_KEY --snapshot snapshots/next.json
npm run ds -- diff snapshots/figma.tokens.json snapshots/next.tokens.json
npm run ds -- diff snapshots/figma.json snapshots/next.json
```

Snapshot data is sorted by object keys; no timestamps are included, so unchanged properties diff cleanly. IDs in the full snapshot belong to one file and can change if objects are rebuilt. The extractor reads all local variables, collections, text/paint/effect/grid styles and page component sets/components, then fetches variant detail by ID. It also captures top-level frames. It does not capture every Figma property, vector path, remote dependency, interaction, asset binary, instance override, or published-library state. It may hit MCP result-size limits on large libraries; split or narrow reads rather than truncate silently. Full pull is not suitable for unrestricted CI until authorization, pagination, rate limits, and large-file handling are tested. Reads are not an atomic Figma revision; avoid concurrent editing during a capture.

Do not auto-convert a Figma snapshot back to desired configuration on the first version. A designer may have changed a token's semantics or created variants outside the intended schema. Proposed follow-up is a three-way plan:

- Base: last approved observed snapshot.
- Git: current desired spec.
- Figma: new observed snapshot.
- Classify create, update, delete, rename, conflict, unmanaged.
- Use stable managed identity and verify IDs; never infer identity from just a name.
- Generate a reviewed patch with explicit operation IDs and expected old values.
- Apply only safe operations after review; verify resulting Figma values. Never silently destroy or recreate component keys used by other files.

## Future code alignment

Keep component implementation technology independent of Figma. Example mapping entry (illustrative only):

```json
{
  "button": {
    "figmaNodeId": "123:456",
    "status": "candidate",
    "sourcePath": "src/components/Button.tsx",
    "exportName": "Button",
    "props": {"Variant": "variant", "Size": "size", "State": "state"},
    "evidence": ["Name and variant dimensions match"],
    "reviewedBy": null
  }
}
```

Matching pipeline: index exports/props/stories, compare semantic purpose, slots, variant axes, token usage, states, accessibility contract; show candidates and missing states. Use a human approval step before invoking Code Connect. Do not treat a visually similar component as equivalent. Use approved code syntax on variables and Code Connect to map Figma components to existing implementation. Generate CSS variables or platform tokens from the approved specification, and add component code generation only after the contract is stable. The current toolkit does not generate production component code or automatically score candidates.

## References

- Remote MCP setup: https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/
- Tool inventory: https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/
- Write native canvas: https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/
- Official figma-use skill: https://github.com/figma/mcp-server-guide/tree/main/skills/figma-use
- Plugin API: https://developers.figma.com/docs/plugins/
- Variables REST API: https://developers.figma.com/docs/rest-api/variables/ (Enterprise access requirements differ from MCP)
- Code Connect: https://developers.figma.com/docs/code-connect/
