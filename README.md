# GeoRender Studio 3D

Open-source, local-first GIS terrain visualization and spatial raster alignment for researchers, planners, students and developers. **Version 0.2.0 — private browser import.**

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

Open http://127.0.0.1:8765 in a browser. Load the synthetic demonstration or import a georeferenced single-band DEM and RGB/RGBA imagery. Choose nearest-neighbour for thematic categories and bilinear for continuous imagery. A non-georeferenced PNG/JPEG can only be used if you can explicitly confirm it corresponds exactly to the output preview extent. Export the current canvas as PNG.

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

- Local FastAPI server, original Canvas renderer (CPU), no external map calls.
- Geospatial raster inspection, metric preview reprojection, common reference grid.
- Nodata handling, partial-overlap detection, RGBA transparency, nearest/bilinear resampling.
- 2D/3D visual modes, camera drag and zoom, five palettes, basic illumination.
- PNG canvas export and aligned preview GeoTIFF CLI.
- Interface strings in PT/EN; some errors/metadata remain in Portuguese.
- Tests with original synthetic GeoTIFF datasets; no claim about third-party adoption.

## Known limitations / Limitações

This is not a production scientific rendering engine. Preview max 180 pixels per dimension; inputs max 25 million pixels and 100 MB each. No advanced GPU engine, QGIS plugin, online DEM download, full layout editor, 4K tiled rendering, vector ingestion or worldfile controls yet. No georeferencing is attached to perspective PNG. Elevation units must be metres; vertical datum conversion is not implemented. Geographic source CRSs are mapped to a local metric projection for suitable regional footprints; confirm suitability for scientific use. The renderer is an orthographic visual approximation. No automatic acquisition of real Minas Gerais data. The GDAL upload API is local-only; the public server serves the interface and synthetic demo. User files are processed in a Web Worker without an upload.

Core/API and browser processing unit tests passed in the development environment. Visual browser interaction and Windows/macOS still require manual testing.

## Online demonstration / Demonstração online

The public Render deployment supports private, browser-side import of GeoTIFF DEMs and RGB/RGBA GeoTIFF or PNG/JPEG textures. No user raster is uploaded. The GDAL API remains blocked in hosted mode. The browser supports north-up PixelIsArea GeoTIFF, EPSG:4326/4674/3857, WGS84 UTM and SIRGAS 2000 UTM south zones 18–25. Unsupported CRSs, internal masks and rotated grids are rejected explicitly; use the local GDAL API or QGIS to reproject. PNG/JPEG requires explicit matching-extent confirmation. Elevation scale/offset and vertical datum conversion are not applied in the browser; use actual metre-valued DEMs. Local GDAL is available as an alternative. For hosted mode, set `GEORENDER_HOSTED_DEMO=1` and serve with `uvicorn app:app --host 0.0.0.0 --port $PORT`. Health endpoint: `/healthz`.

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
