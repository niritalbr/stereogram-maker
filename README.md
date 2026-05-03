# Stereogram Studio

Browser-based stereogram generator focused on a professional workflow with a low-friction UI.

## Current implementation slice

- Responsive studio shell with Easy and Pro modes
- Pattern studio with procedural patterns and image pattern upload
- Depth studio with up to 8 editable layers and image-derived depth maps
- GLB/GLTF bundle import with browser-side depth map extraction into any layer
- First-pass client-side autostereogram renderer on canvas
- Export presets for browser-side PNG and WebP delivery
- Quality assistant with comfort and pattern guidance

## Local runtime

This workspace uses a portable Node runtime in `.tools/node-v22.15.0-win-x64` because Node was not available on the machine PATH.

## Commands

Use the local npm executable if global Node is still unavailable:

```powershell
$env:Path = "$(Resolve-Path .\.tools\node-v22.15.0-win-x64);$env:Path"
& .\.tools\node-v22.15.0-win-x64\npm.cmd install
& .\.tools\node-v22.15.0-win-x64\npm.cmd run dev
```

## Next implementation steps

- Add true GLB/GLTF depth rendering with Three.js
- Add local depth inference model loading and caching
- Add export presets and project save/load
- Add worker offload and golden-image tests