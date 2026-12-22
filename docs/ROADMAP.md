# Roadmap

- **0.1 — MVP:** core (implemented), local viewer (implemented, visual browser validation pending), synthetic tests (passed), docs and CI configuration.
- **0.2 — Browser import:** implemented private GeoTIFF import/reprojection for common CRSs, RGBA/PNG texture, export presets and tests.
- **0.3 — Geographic accuracy:** worldfiles, control points, full-resolution/blockwise alignment, vertical units, validation with openly licensed Minas Gerais data.
- **0.4 — Distribution:** installable published package (name availability check first), QGIS connector and QGIS plugin review, Colab UI, releases, benchmark data.
- **0.5 — Map design:** multilayer vector/raster, editable cartographic layouts, accessible palettes, georeferenced orthographic export.
- **0.6 — Rendering:** GPU engine, large-grid tiles and LOD, shadows, atmosphere, water and 3D model export.
- **Long-term:** multilingual guides, community governance, real user feedback and compatibility matrix.

Stages are goals, not completed features. Do not claim usage, independent contributors or package downloads until supported by verifiable records.

## Shipped after the initial plan

- **0.3:** shaded relief, sun presets, shadows and PNG print controls.
- **0.4:** presets for cartographic styling, one-ink hatching, block terrain, slope/aspect, contours, profile CSV, preview OBJ and fixed print layout.

## Next priority

1. Worldfiles and manual registration checks; full-resolution raster validation with public Brazilian datasets.
2. QGIS connector and user-selectable multilayer GeoJSON/GeoPackage processing.
3. Export georeferenced analytic rasters/contours, reusable project settings, higher-resolution renderer and GPU.
4. Optional water, atmosphere, scientific mesh export and native-resolution rendering.

- **0.5 shipped:** world files (north-up), explicit EPSG and private multiple GeoJSON overlay with 2D paths and preview 3D draping. Native SHP/GPKG/KML, edit attributes, full resolution and QGIS plug-in remain pending.
