# Contributing / Contribuindo

Open an issue describing a genuine GIS problem, expected result, input CRS, raster resolution and a minimal reproducible example. Do not disclose restricted datasets. Fork, create a focused branch, add tests and open a PR. No artificial stars, duplicate issues or metric manipulation. Meaningful documentation and reproducible validation are valued.

```bash
python -m pip install -r requirements.txt
python -m pip install httpx
python -m unittest discover -s tests -v
node --check web/viewer.js
```

Use only appropriately licensed sample files; document their origin and license. Explain limitations, preserve spatial metadata and use nearest-neighbour for categorical data unless explicitly justified. Review every generated change before merging.
