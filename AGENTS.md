# Working on VRodos

This is the plugin’s canonical agent guide. Keep general instructions here. Read the relevant technical sections below before changing a subsystem and preserve their contracts. Update the owning guide when behavior changes. Keep measurements and superseded plans in the [archive](documentation/archive/README.md).

## Where to start

| Change | Required reference |
| --- | --- |
| Editor, imports, placement roles, diaries, runtime ownership or tools | [Architecture](documentation/development/architecture.md) |
| Files, sharing, permissions or cleanup | [Storage](documentation/development/storage.md) |
| GLB processing, bakes, previews or job recovery | [Asset optimization](documentation/development/asset-optimization.md) |
| Settings, device routing, lazy chunks, publishing or export | [Compiler](documentation/development/compiler.md) |
| Rendering, performance, collision, movement or WebXR | [Rendering](documentation/development/rendering.md) |
| Controllers, teleport UI, CEFR, assessments, media or fonts | [Spatial UI](documentation/development/spatial-ui.md) |
| Host requirements or scheduler | [Deployment](documentation/deployment.md) |
| Acceptance, hardware checks or deferred work | [Roadmap](documentation/roadmap.md) |

Use the [README](README.md) for user workflows. Keep one source of truth per topic. Avoid tool-specific instruction copies.

## Source and security boundaries

- Use `VRodos_Path_Manager` for URLs and paths. Keep PHP in `includes/`, templates in `templates/` and public assets in `assets/`. Source compile prototypes live in `templates/runtime/aframe/`. Never edit generated clients, uploaded publications or migration input under `runtime/build/` as source.
- Keep mutable authoring data private and ID-owned. Only publish validated dependencies through the compiler’s locked project transaction. Preserve shared assets during cleanup. Never edit generated bundles or `node_modules` by hand.
- Validate WordPress IDs with `absint()` and plain strings with `sanitize_text_field()`. Authenticate mutations and check nonce, capabilities, ownership and project membership. Keep secrets out of logs, HTML and responses. Protect `.env` and `services/vrodos-network-runtime/server/keys.json`. Proxy MediaVerse recording uploads through authenticated WordPress actions.
- Keep cleanup separate from behavior changes. Do not recreate `js_libs/`, `includes/templates/` or top-level `css/` and `images/`.

## Templates and editor

- Page templates emit full HTML with `wp_head()` and `wp_footer()`. Register scripts and styles in `VRodos_Asset_Manager`. Avoid template enqueues, library script tags and inline event handlers.
- Use Tailwind and DaisyUI `tw-` classes such as `tw-btn` and `tw-modal`. Avoid the old `d-` prefix. Put `data-theme="emerald"` only on `<html>` and `vrodos-manager-wrapper` on every rendered body. Use explicit sibling CSS for important state styling instead of `peer-checked:tw-*`. Keep `tailwind.config.js` content paths current.
- Edit `assets/css/vrodos_modern.css`. Treat `assets/css/vrodos_modern_compiled.css` as generated. Normally rely on `npm run watch:css`. Run `npm run build:css` only for an explicitly requested CSS build.
- Category icons come from `assets/js/editor/vrodos_icons.js` and its PHP mirror `vrodos_get_asset_category_icon()`. Use `<i data-lucide="icon-name">` and call `lucide.createIcons()` after dynamic insertion.
- One unit equals one metre. Preserve placement identity, signed transforms and undo history. Use the save queue directly. Never select, rescale or save a placement automatically on load.

## Compiler and runtime

- Use `compile(VRodos_Compile_Request)` and the shared settings contract. Apply project policy consistently across variants. Keep artistic settings scene-specific and emit concrete profiles. Use published entrypoints for shared links.
- A-Frame owns one Three instance, the render loop, WebXR tracking and controller rays. Move the authored world in immersive VR. Keep optional chunks lazy and dispose owned resources through `RuntimeResources`.
- For upstream rendering issues, inspect upstream docs, examples, installed sources and integration first. Use deterministic `scripts/build/vendor-patches.mjs` patches gated by runtime policy. Cover every affected pass, add an output regression test, diagnostics and an A/B flag. Test major Three upgrades in isolation.

## Verify and hand off

1. Check edited PHP with `php -l` and JavaScript with `node --check`. Register regression scripts in `scripts/regression-test-catalog.mjs`. PHP tests run in separate processes.
2. Follow the [build matrix](documentation/development/architecture.md#build-and-verification) for changed inputs. Include intentionally regenerated files. `npm run check:runtime` does not regenerate them.
3. Run `npm run check:runtime` for compiler or runtime changes and `git diff --check`. Report any failed or skipped checks.
4. Recompile representative clients after runtime changes. Use browser traces for playback and real devices for immersive changes. State which hardware was actually tested.
5. Provide a commit message in text. Never commit or push. Stop only development servers you started.
