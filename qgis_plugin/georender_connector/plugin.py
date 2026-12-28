from pathlib import Path
from qgis.PyQt.QtWidgets import QAction, QInputDialog, QFileDialog, QMessageBox
from qgis.PyQt.QtCore import QUrl
from qgis.PyQt.QtGui import QDesktopServices
from qgis.core import QgsProject, QgsRasterLayer, QgsRasterPipe, QgsRasterFileWriter, QgsRasterProjector, QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsRectangle
from osgeo import gdal
import math
import json

class GeoRenderConnector:
    def __init__(self, iface):
        self.iface = iface
    def initGui(self):
        self.action = QAction("Exportar para GeoRender", self.iface.mainWindow())
        self.action.triggered.connect(self.run)
        self.iface.addPluginToMenu("GeoRender", self.action)
        self.iface.addToolBarIcon(self.action)
    def unload(self):
        self.iface.removePluginMenu("GeoRender", self.action)
        self.iface.removeToolBarIcon(self.action)
    def run(self):
        parent = self.iface.mainWindow()
        layers = [l for l in QgsProject.instance().mapLayers().values() if isinstance(l, QgsRasterLayer) and l.isValid()]
        if not layers:
            QMessageBox.warning(parent, "GeoRender", "Adicione um MDE raster ao projeto.")
            return
        labels = [f"{l.name()} [{l.id()}]" for l in layers]
        name, ok = QInputDialog.getItem(parent, "GeoRender", "MDE de banda única, em metros", labels, 0, False)
        if not ok: return
        dem = layers[labels.index(name)]
        if dem.bandCount() != 1:
            QMessageBox.warning(parent, "GeoRender", "O MDE deve ter uma banda.")
            return
        texname, ok = QInputDialog.getItem(parent, "GeoRender", "Textura raster renderizada (opcional)", ["Sem textura"] + labels, 0, False)
        if not ok: return
        texture = None if texname == "Sem textura" else layers[labels.index(texname)]
        epsg, ok = QInputDialog.getInt(parent, "GeoRender", "EPSG métrico de destino (ex.: 31983 ou 31984)", 31983, 1, 999999)
        if not ok: return
        crs = QgsCoordinateReferenceSystem(f"EPSG:{epsg}")
        if not crs.isValid() or crs.isGeographic():
            QMessageBox.warning(parent, "GeoRender", "Selecione um SRC projetado válido.")
            return
        size, ok = QInputDialog.getInt(parent, "GeoRender", "Maior dimensão em pixels", 1200, 64, 4000)
        if not ok: return
        folder = QFileDialog.getExistingDirectory(parent, "Pasta de exportação")
        if not folder: return
        try:
            context = QgsProject.instance().transformContext()
            extent = QgsCoordinateTransform(dem.crs(), crs, context).transformBoundingBox(dem.extent())
            span = max(extent.width(), extent.height())
            if not math.isfinite(span) or span <= 0: raise ValueError("Extensão inválida")
            res = span / size
            cols = max(1, math.ceil(extent.width()/res))
            rows = max(1, math.ceil(extent.height()/res))
            extent = QgsRectangle(extent.xMinimum(), extent.yMaximum()-rows*res, extent.xMinimum()+cols*res, extent.yMaximum())
            out = Path(folder)
            targets = [(dem, out/"mde.tif", False)]
            if texture: targets.append((texture, out/"textura.tif", True))
            if any(p.exists() for _,p,_ in targets): raise ValueError("Arquivos já existem; escolha uma pasta vazia.")
            for layer, path, rendered in targets:
                pipe = QgsRasterPipe()
                if not pipe.set(layer.dataProvider().clone()): raise RuntimeError("Falha no provedor raster")
                if rendered and not pipe.set(layer.renderer().clone()): raise RuntimeError("Falha no renderizador")
                projector = QgsRasterProjector()
                projector.setCrs(layer.crs(), crs, context)
                if not pipe.insert(pipe.size(), projector): raise RuntimeError("Falha na reprojeção")
                writer = QgsRasterFileWriter(str(path))
                writer.setOutputFormat("GTiff")
                result = writer.writeRaster(pipe, cols, rows, extent, crs, context)
                if int(result) != 0: raise RuntimeError(f"Falha na exportação: {result}")
            dem_ds = gdal.Open(str(out/"mde.tif"))
            if dem_ds is None or dem_ds.RasterCount != 1: raise RuntimeError("MDE exportado inválido")
            if texture:
                ds = gdal.Open(str(out/"textura.tif"))
                if ds is None or ds.RasterCount not in (3,4): raise RuntimeError("Textura não exportada como RGB/RGBA")
                if (ds.RasterXSize, ds.RasterYSize) != (dem_ds.RasterXSize, dem_ds.RasterYSize) or ds.GetGeoTransform() != dem_ds.GetGeoTransform(): raise RuntimeError("Grades exportadas não coincidem")
                png = gdal.Translate(str(out/"textura.png"), ds, format="PNG", creationOptions=["WORLDFILE=YES"])
                if png is None: raise RuntimeError("Falha ao criar PNG")
                png = None
                ds = None
            (out/"georender_metadata.json").write_text(json.dumps({"epsg":epsg,"cols":cols,"rows":rows,"pixel_size_m":res,"bounds":[extent.xMinimum(),extent.yMinimum(),extent.xMaximum(),extent.yMaximum()],"dem":"mde.tif","texture":"textura.tif" if texture else None}, indent=2), encoding="utf-8")
            dem_ds = None
            QMessageBox.information(parent, "GeoRender", f"Arquivos exportados. EPSG:{epsg}, {cols} × {rows} pixels. Importe o MDE e a textura GeoTIFF no GeoRender.")
            QDesktopServices.openUrl(QUrl("https://georender-studio-3d.onrender.com/"))
        except Exception as exc:
            QMessageBox.critical(parent, "GeoRender", str(exc))
