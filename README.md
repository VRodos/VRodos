# VRodos

VRodos lets you build 3D scenes in WordPress and publish them as A-Frame experiences for desktop browsers, standalone VR headsets and PC VR. Authors work in a Three.js editor. Visitors open a published link and can enter immersive VR on supported devices.

## Publish your first scene

1. Create a project and a scene. Choose **Archaeological Site** if you need excavation timelines and find diaries.
2. Open **Assets** and drag a model into the scene. Check its dimensions in metres. Use **Add → Plane** for simple ground.
3. In **Scene options**, choose navigation and a background. Try **Horizon** for a procedural sky or **HDRI** for a panorama with optional lighting and reflections.
4. Save, then open **Build**. Choose **Automatic** and **Single-player static** for one hosted link across desktop and VR. Use **Launch** to test before sharing.

## Guides

| I want to | Start here |
| --- | --- |
| Place objects, calibrate a scan or set movement | [Scene editor](documentation/authoring/scene-editor.md) |
| Import models and materials, add text or configure interactions | [Assets](documentation/authoring/assets.md) |
| Set the sky, light materials or prepare headset bakes | [Backgrounds and lighting](documentation/authoring/backgrounds-and-lighting.md) |
| Measure an excavation or record finds | [Spatial diaries](documentation/authoring/spatial-diaries.md) |
| Choose quality, export a ZIP or learn the controls | [Publishing and playback](documentation/authoring/publishing.md) |
| Install, upgrade or troubleshoot a server | [Deployment](documentation/deployment.md) · [Network service](services/vrodos-network-runtime/README.md) |

## Development

Start with [architecture and verification](documentation/development/architecture.md). Follow a scene through [storage](documentation/development/storage.md), [asset optimization](documentation/development/asset-optimization.md), [compilation](documentation/development/compiler.md), [rendering](documentation/development/rendering.md) and [spatial UI](documentation/development/spatial-ui.md).

See the [dependency inventory](documentation/development/runtime-library-audit.md), [roadmap](documentation/roadmap.md) and [evidence archive](documentation/archive/README.md) for package versions, pending checks and previous findings.

## Credits

- Anastasios Papazoglou Chalikias
- Elias Kouslis
- Dimitrios Ververidis

[VRodos website](https://vrodos.iti.gr)

## License

See the [license](LICENSE).
