# Signed-in MCP client workflow

Use this workflow in the editor/agent connected to the official remote Figma MCP server. The code is deterministic; the agent transports it, verifies results and resolves page/component IDs. Do not replace scripts with an improvised redesign.

## Bootstrap instruction

> Use the official Figma MCP and load the current figma-use skill and required references before executing use_figma. Target only this fresh Figma Design file: [PASTE FIGMA DESIGN FILE URL]. Work in this repository. First run npm run ds -- validate and npm run ds -- emit. Read out/bootstrap-jobs.json. Inspect the tool schemas, confirm the correct file key and authenticate. If create_session is available, open a session and pass its ID to later calls. Execute the inspection job first, inspect existing collections and pages, then the foundations job and pages job. Pass each exact job's code to use_figma, with a short description and supported skillNames. Return structured IDs and stop on errors or collisions; do not blindly retry or overwrite existing objects. Save returned page name/ID mappings into a local out/build-map.json of the shape below. Do not publish the library.

```json
{
  "pages": {
    "Foundations": "<returned id>",
    "Assets": "<returned id>",
    "Controls": "<returned id>",
    "Composites": "<returned id>",
    "Patterns": "<returned id>",
    "Guidelines": "<returned id>"
  }
}
```

Then run:

```sh
npm run ds -- emit --map out/build-map.json
```

> Execute the canvas jobs from out/canvas-jobs.json. Preserve existing named objects. Record every returned component family ID in the components field of out/build-map.json, keyed by the job name (button, input, etc.). Do not confuse the foundations showcase or guidelines jobs with component jobs. Run emit again using the completed mapping. Execute only the newly available pattern jobs. Inspect actual node metadata, validate variant dimensions, and use get_screenshot to visually review each page; correct flaws explicitly rather than recreating existing components without approval. Use save_file_version where available and requested.

Never guess IDs. If the official tool schema or API changes, inspect its returned error, update the adapter/script explicitly and test on a disposable file.

## Pull instruction

> Use inventory.js with INPUT.kind pages, collections, variables, textStyles, effectStyles, gridStyles, paintStyles separately. For each returned variables/style list, run detail.js with the corresponding kind and explicit ID batches (maximum 8 in this starter). For each page, run inventory.js twice with INPUT.kind components and frames plus pageId. For each returned node, run detail.js with pageId, id and kind. For component sets request each variant by variantId separately. Return only structured data; don't edit anything. Store the returned records in a snapshot following src/cli.mjs pull implementation, keyed by ID. Never invent missing data or silently omit failed calls. Prefer the direct CLI for machine serialization when an authorized MCP token is available. Normalize token names using observed() in src/model.mjs, then compare and commit the resulting snapshots after review.

If the signed-in agent cannot call the necessary tools, stop and report which feature or permission is missing.
