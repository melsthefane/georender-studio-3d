# GeoRender Studio 3D

Open-source, local-first GIS terrain visualization and spatial raster alignment for researchers, planners, students and developers. **Version 0.6.1 — online reference maps and creative cartography.**

[Português](#português) · [English](#english) · [Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md)

## English

GeoRender turns elevation and thematic imagery into an interactive 3D terrain preview. Its reusable Python core addresses a common GIS problem: rasters with different spatial extents, resolutions or coordinate systems must be aligned geographically, not stretched based on their image dimensions.

### Run locally (Python 3.10+)

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements.txt
python run.py
```

Open http://127.0.0.1:8765 in a browser. Load the synthetic demonstration or import a georeferenced single-band DEM and RGB/RGBA imagery. Choose nearest-neighbour for thematic categories and bilinear for continuous imagery. A PNG/JPEG can be registered by a north-up world file plus its EPSG code, or used unreferenced only with explicit matching-preview-extent confirmation. Export the current canvas as PNG.

### Reuse the Python package

```bash
python -m pip install .
georender inspect examples/demo_dem.tif
georender align examples/demo_dem.tif examples/demo_texture.tif aligned.tif --size 144
```

The CLI output is a **georeferenced aligned preview grid**, not a high-resolution final product. The primary project does not require proprietary GIS, paid APIs, cloud services, or a GPU.

## Português

Ferramenta de código aberto para transformar modelos digitais de elevação e mapas temáticos em cenas tridimensionais. O núcleo Python resolve um problema recorrente no QGIS e em outros SIGs: rasters com extensões, resoluções e sistemas de referência distintos devem ser alinhados por coordenadas geográficas, não apenas redimensionados.

### Como iniciar

No Windows, execute `install_windows.bat` para criar o ambiente e instalar as dependências; depois execute `start_windows.bat`. Ou siga os comandos acima no terminal. A aplicação roda em http://127.0.0.1:8765. No Linux/macOS siga os comandos equivalentes.

1. Carregue a demonstração (dados artificiais, não representam relevo real).
2. Importe um MDE GeoTIFF de banda única, com SRC e elevação em metros.
3. Acrescente uma textura RGB/RGBA georreferenciada ou deixe sem textura.
4. Processe e visualize em 2D/3D. Ajuste paleta, exagero, câmera, luz e opacidade.
5. Exporte PNG da visualização. Para GeoTIFF alinhado de prévia, use a CLI.

### Preparação no QGIS

Exporte o MDE em GeoTIFF com uma banda e valores de elevação reais; não use uma imagem colorizada como MDE. Para textura, exporte a camada como imagem renderizada RGB/RGBA em GeoTIFF com SRC. Evite usar print de layout, legenda ou escala como textura. Para testar, use os arquivos na pasta examples.

## Current features / Recursos atuais

- Local FastAPI server, original Canvas renderer (CPU), optional external reference map (off by default).
- Geospatial raster inspection, metric preview reprojection, common reference grid.
- Nodata handling, partial-overlap detection, RGBA transparency, nearest/bilinear resampling.
- 2D/3D visual modes, camera drag and zoom, eight palettes, Horn-gradient shading, approximate terrain shadows and valley occlusion.
- PNG canvas export (up to 8192 px on the long edge; 40 MP maximum), aspect-ratio presets, transparent background and embedded 72–600 DPI; aligned preview GeoTIFF CLI.
- Interface strings in PT/EN; some errors/metadata remain in Portuguese.
- Tests with original synthetic GeoTIFF datasets; no claim about third-party adoption.

## Known limitations / Limitações

This is not a production scientific rendering engine. Preview max 180 pixels per dimension; inputs max 25 million pixels and 100 MB each. No native-resolution lighting, advanced GPU engine, QGIS plugin, online DEM download, freeform layout editor, tiled rendering, vector ingestion or advanced control-point registration yet. No georeferencing is attached to perspective PNG. Elevation units must be metres; vertical datum conversion is not implemented. Geographic source CRSs are mapped to a local metric projection for suitable regional footprints; confirm suitability for scientific use. The renderer is an orthographic visual approximation. No automatic acquisition of real Minas Gerais data. The GDAL upload API is local-only; the public server serves the interface and synthetic demo. User files are processed in a Web Worker without an upload.

Core/API and browser processing unit tests passed in the development environment. Visual browser interaction and Windows/macOS still require manual testing.

## Online demonstration / Demonstração online

The public Render deployment supports private, browser-side import of GeoTIFF DEMs and RGB/RGBA GeoTIFF or PNG/JPEG textures. No user raster is uploaded. The GDAL API remains blocked in hosted mode. The browser supports north-up PixelIsArea GeoTIFF, EPSG:4326/4674/3857, WGS84 UTM and SIRGAS 2000 UTM south zones 18–25. Unsupported CRSs, internal masks and rotated grids are rejected explicitly; use the local GDAL API or QGIS to reproject. PNG/JPEG requires a world file with a supported EPSG or explicit matching-extent confirmation. Elevation scale/offset and vertical datum conversion are not applied in the browser; use actual metre-valued DEMs. Local GDAL is available as an alternative. For hosted mode, set `GEORENDER_HOSTED_DEMO=1` and serve with `uvicorn app:app --host 0.0.0.0 --port $PORT`. Health endpoint: `/healthz`.

## Shaded relief and print composition / Relevo sombreado e impressão

Version 0.3 adds a separate grayscale hillshade view and shaded 3D textures. The original browser implementation uses 3×3 Horn gradients, bounded directional ray sampling and an approximate local horizon occlusion term. The shadows and occlusion are artistic approximations on the **preview grid**, not physical soft shadows, ray tracing or native DEM-resolution rendering. The sun controls affect the preview and export; use a vertical exaggeration of 1 for an unexaggerated slope. Choose daylight, low sun or diffuse presets, or tune each control independently.

Export formats: current canvas, 16:9, 3:2, 1:1, 4:5 and 9:16; optional PNG transparency; embedded 72, 150, 300 or 600 DPI. 8K is available for sufficiently wide/tall formats within a 40-million-pixel allocation limit. More output pixels do not increase the underlying elevation mesh resolution. Export remains an unreferenced illustration; scale bar is only shown in north-up 2D modes.

Inspiration: [TopoRender by Victor Vasconcelos](https://github.com/victorvasconcel0s/TopoRender) (MIT), particularly relief shading, lighting controls and print composition. GeoRender implements its own browser algorithms and interface; no TopoRender source code was copied. Its native-resolution Numba renderer, physical ocean, clouds and global illumination are not implemented in GeoRender.

## Simple cartography and GIS analysis / Cartografia e análise GIS

- Five original one-click scene presets: elevation atlas, golden relief, monochromatic engraving, terrain block and illuminated thematic overlay. Presets change presentation, not source elevation values.
- The engraving mode uses one selectable ink and two discrete crosshatch directions derived from lighting thresholds; it does not use a continuous color ramp.
- North-up 2D slope (percentage classes) and downhill aspect (eight compass sectors), computed using Horn derivatives on the **metric preview grid**, without vertical exaggeration. Flat aspect and NoData/border derivatives remain undefined.
- Preview contour lines use piecewise-linear triangular interpolation, selectable metre interval and a bounded number of levels; no contour vector export yet.
- Select two points in the 2D map to plot a topographic cross-section and export CSV with distance, projected coordinates, altitude and CRS. Missing elevations are left blank.
- Export the existing preview mesh as OBJ, in local metric coordinates, with CRS and origin documented in comments, optional visual exaggeration and NoData faces omitted. This is an open surface, not a watertight print model; no texture/MTL export.
- Optional print composition includes title, subtitle, source/author, CRS, slope/aspect legend or altitude range, and north-up scale bar. The PNG is not georeferenced. The 3D block walls are decorative; they do not change the mesh or elevations.

Conceptual references: [GeoBlender](https://github.com/joewdavies/geoblender) (QGIS preparation and simplified orthographic scene workflow), [rayshader](https://github.com/tylermorganwall/rayshader) (terrain overlays, block visualization and model export), and [Monochromatic Maps](https://github.com/maptimelex/monochromatic-maps) (single-ink hatching). All implementation and assets are original; third-party tutorial content and code are not redistributed. Professional quantitative analysis should use the original full-resolution DEM, for example in QGIS. This is a preview-grid analysis tool.

## QGIS interoperability / Interoperabilidade QGIS

- Optional PNG/JPEG world file (PGW, JGW, WLD, etc.) with explicit source EPSG. The six affine parameters locate pixel centres, not corners; rotated or flipped files are rejected. Do not tick matching extent when using real registration. The browser registers the image and reprojects it to the DEM preview grid. This workflow is available in the browser import engine only.
- Import up to five GeoJSON layers (RFC 7946, WGS84 longitude/latitude, with no legacy CRS member). Point, line, polygon and multi geometries are supported; polygon holes are preserved in 2D. Each layer has individual visibility, color and opacity. In 3D the geometry is rasterized onto the preview grid (not extruded), and is therefore less detailed than the 2D view. Layers are cleared when the terrain changes. Limits: 10 MB, 10,000 features and 150,000 vertices per layer. Files remain local.
- QGIS workflow: export DEM as one-band elevation GeoTIFF; export a thematic map image with its corresponding world file and record its EPSG; export vector layers as GeoJSON with EPSG:4326 and RFC 7946 format. Import the DEM and texture first, then vectors. See [QGIS guide](docs/QGIS_WORKFLOW.md).
- GeoPackage, SHP, KML native import, editable attributes, full-resolution draping and QGIS plugin remain future work. A world file around a print layout with title/legend margins is not a valid substitute for a georeferenced map image.

## Map design and optional WebGIS context

- The optional **Mapa-base** panel provides four OpenFreeMap styles (Positron, Liberty, Bright, Dark), using MapLibre GL JS 5.9.0 (BSD-3-Clause), loaded from a version-pinned CDN with subresource integrity inside a sandboxed iframe. Attribution remains visible. No key, account or paid service is needed. OpenStreetMap standard raster tiles (Leaflet 1.9.4, BSD-2-Clause, CDN with SRI) provide a non-WebGL fallback, with attribution and interactive viewing only per https://operations.osmfoundation.org/policies/tiles/. No offline export or prefetch. The map is for interactive context and is intentionally not included in PNG/OBJ exports or used as a DEM. It is not a satellite imagery service.
- Your geographic files stay local. Opening the optional reference map sends tile requests to the external provider for the viewed area; an approximate transformed terrain footprint is passed to the isolated viewer only after clicking the button. No MDE, texture, or vector feature attributes are sent. Closing the panel unloads it. Service availability is not guaranteed.
- Original visual tools inspired by [Anita Graser's vintage map tutorial](https://anitagraser.com/2013/07/29/vintage-map-design-using-qgis/) and [elevation blending](https://anitagraser.com/2013/12/23/vienna-elevation-model/), and [John Nelson's cartimagery tutorial](https://www.esri.com/arcgis-blog/products/arcgis-pro/mapping/blending-a-balance-between-imagery-and-cartography-cartimagery) and [multidirectional hillshade ideas](https://www.esri.com/arcgis-blog/products/arcgis-pro/mapping/hack-a-silky-hillshade-in-arcgis-pro-with-effects-and-blends-and-gumption). No tutorial artwork, proprietary styles or code are copied.
- Texture blend modes: normal, multiply, screen, overlay, soft light; custom three-stop ramp; tinted relief in 2D; approximate three-direction lighting; vector glow in 2D; paper, pastel and night presets. Visual effects do not change source elevations or slope/aspect classes.

## Browser development

```bash
npm ci
npm test
npm run build
```

The worker bundle is committed so Python-only installs do not require Node. See THIRD_PARTY_NOTICES.md for dependency licenses.

## License

Proposed MIT license for original code. Third-party dependencies retain their own licenses. No proprietary assets or code from the conceptual reference projects are included. Synthetic examples are distributed under CC0 as described in examples/README.md.

## Community

Contributions from GIS practitioners are welcome: reproducible alignment cases, documentation, accessibility, unit conversions, scientific validation and performance. See CONTRIBUTING.md and docs/PROJECT_SCOPE.md.
