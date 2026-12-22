# Changelog
## 0.6.2 — Safe reference map fallback
- Disable direct OpenStreetMap raster tiles after access denial; non-WebGL mode displays only the study-area outline without tile requests.
## 0.6.1 — Non-WebGL reference map
- OpenStreetMap raster fallback for browsers lacking WebGL; explicit provider selection and no tile export/prefetch.
## 0.6.0 — WebGIS reference maps and creative design
- Optional OpenFreeMap context viewer with four styles, visible attribution and projected terrain footprint. Not exported with the terrain.
- Five texture blending modes, custom elevation colors, tinted relief, multidirectional light, 2D vector glow and three original scene presets.
- Four additional blend/footprint tests; concept references to Anita Graser and John Nelson.
## 0.5.0 — QGIS registration and vector overlays
- North-up world files with explicit EPSG for PNG/JPEG textures; correct pixel-centre placement.
- Up to five WGS84 GeoJSON layers, individual color, visibility and opacity, precise 2D paths and preview-grid 3D draping.
- QGIS workflow guide and six new registration/vector tests.
## 0.4.0 — Simple cartography and GIS preview tools
- Five scene presets, monochrome hatching and decorative 3D block sides.
- Metric preview slope, aspect, contours and two-point terrain profiles with CSV.
- OBJ terrain mesh export; print sheet title, credits and thematic legends.
- Six additional GIS tests and mocked canvas UI smoke test; original implementation with conceptual references documented.
## 0.3.0 — Shaded relief and print composition
- Original Horn-gradient lighting, bounded directional shadows, local horizon occlusion, grayscale relief view, three light presets and three new palettes.
- Transparent PNG, six aspect choices, 72–600 DPI metadata and 8K long-edge output within a 40 MP cap.
- Seven new JavaScript tests for shading, export dimensions and PNG metadata.
- Credit to TopoRender for feature inspiration; no source code copied.
## 0.2.0 — Private browser import
- Decode common GeoTIFFs and align RGB(A) overlays entirely in a Web Worker; no server upload.
- Explicit CRS constraints, NoData, transparency and overlap checks.
- 2K/4K PNG export, camera pan and north-up scale bar.
- Six independent JavaScript processing tests in addition to fourteen Python tests.
## 0.1.0 — Initial MVP
- Raster inspection and preview-scale alignment API and CLI.
- Local 2D/3D terrain viewer, original synthetic examples, palettes and PNG export.
- Synthetic geospatial test suite and initial contribution docs.
- Browser verification pending due to missing Chromium executable in development environment.
