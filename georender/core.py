"""Coordinate-aware DEM and RGB(A) alignment; no network access."""
from pathlib import Path
from dataclasses import dataclass
import numpy as np
import rasterio
from rasterio.crs import CRS
from rasterio.enums import Resampling, ColorInterp
from rasterio.transform import from_bounds, array_bounds
from rasterio.warp import calculate_default_transform, reproject, transform_bounds
from PIL import Image

MAX_PIXELS = 25_000_000
MAX_PREVIEW = 180
ALLOWED = ("GTiff", "PNG", "JPEG")

@dataclass
class Terrain:
    elevation: np.ndarray
    transform: object
    crs: CRS
    source: dict

    @property
    def bounds(self):
        h,w = self.elevation.shape
        return array_bounds(h,w,self.transform)

def validate(ds):
    if ds.driver not in ALLOWED:
        raise ValueError("Formato não suportado: use GeoTIFF, PNG ou JPEG.")
    if ds.width * ds.height > MAX_PIXELS:
        raise ValueError("Limite de 25 milhões de pixels. Recorte ou reamostre no QGIS.")
    if not ds.width or not ds.height:
        raise ValueError("Raster vazio.")

def inspect_raster(path):
    with rasterio.open(path) as ds:
        validate(ds)
        return dict(name=Path(path).name, driver=ds.driver, width=ds.width,
                    height=ds.height, bands=ds.count, dtype=list(ds.dtypes),
                    crs=str(ds.crs) if ds.crs else None,
                    epsg=ds.crs.to_epsg() if ds.crs else None,
                    bounds=list(ds.bounds) if ds.crs else None,
                    resolution=list(ds.res), nodata=ds.nodata if ds.nodata is not None and np.isfinite(ds.nodata) else None,
                    color_interpretation=[x.name for x in ds.colorinterp])

def metric_crs(ds):
    if not ds.crs:
        raise ValueError("O MDE precisa de SRC e georreferenciamento.")
    if ds.crs.is_projected:
        if abs(ds.crs.linear_units_factor[1]-1)<1e-9:
            return ds.crs
    west,south,east,north=transform_bounds(ds.crs,"EPSG:4326",*ds.bounds)
    if east-west>30 or north-south>25 or not -80 <= (south+north)/2 <=84:
        raise ValueError("Área ampla/polar: reprojete antes para um SRC métrico adequado.")
    # Local azimuthal equidistant avoids arbitrary UTM zone splits.
    return CRS.from_string(f"+proj=aeqd +lat_0={(south+north)/2} +lon_0={(west+east)/2} +datum=WGS84 +units=m +no_defs")

def prepare_terrain(path, max_size=144):
    """Return a north-up preview grid in metres; elevations must be metres."""
    if not 16 <= max_size <= MAX_PREVIEW:
        raise ValueError("Resolução de prévia fora de 16–180 pixels.")
    with rasterio.open(path) as ds:
        validate(ds)
        if ds.count != 1 or ds.colorinterp[0] == ColorInterp.palette:
            raise ValueError("MDE deve ter uma banda de elevação numérica, não RGB/RGBA ou paleta.")
        if not ds.crs:
            raise ValueError("MDE sem SRC. Exporte um GeoTIFF georreferenciado.")
        target=metric_crs(ds)
        if ds.crs == target and ds.transform.b == 0 and ds.transform.d == 0 and ds.transform.a > 0 and ds.transform.e < 0:
            bounds=tuple(ds.bounds)
            bw,bh=ds.width,ds.height
        else:
            tr,bw,bh=calculate_default_transform(ds.crs,target,ds.width,ds.height,*ds.bounds)
            bounds=array_bounds(bh,bw,tr)
        factor=min(1,max_size/max(bw,bh))
        w,h=max(2,round(bw*factor)),max(2,round(bh*factor))
        tf=from_bounds(*bounds,w,h)
        data=np.full((h,w),np.nan,dtype="float32")
        src=ds.read(1,masked=True).astype("float32").filled(np.nan)
        scale=ds.scales[0]; offset=ds.offsets[0]
        src=src*scale+offset
        src[~np.isfinite(src)]=np.nan
        reproject(src,data,src_transform=ds.transform,src_crs=ds.crs,
                  src_nodata=np.nan,dst_transform=tf,dst_crs=target,
                  dst_nodata=np.nan,resampling=Resampling.bilinear)
        if np.count_nonzero(np.isfinite(data))<4:
            raise ValueError("MDE não possui elevações válidas suficientes.")
        return Terrain(data,tf,target,inspect_raster(path))

def align_texture(path, terrain, assume_extent=False, method="nearest"):
    """Align RGB(A) texture to terrain. PNG/JPEG needs explicit extent assumption if unreferenced."""
    if method not in ("nearest","bilinear"):
        raise ValueError("Método de reamostragem inválido.")
    h,w=terrain.elevation.shape
    with rasterio.open(path) as ds:
        validate(ds)
        if ds.count not in (3,4) or any(x!="uint8" for x in ds.dtypes):
            raise ValueError("Textura deve ser RGB/RGBA de 8 bits, exportada como mapa renderizado.")
        rgb=ds.read([1,2,3]).astype(np.float32)
        alpha=ds.dataset_mask().astype(np.float32)/255
        if ds.count==4:
            alpha=np.minimum(alpha,ds.read(4).astype(np.float32)/255)
        if ds.crs:
            src_crs,src_transform=ds.crs,ds.transform
        elif assume_extent:
            src_crs=terrain.crs
            src_transform=from_bounds(*terrain.bounds,ds.width,ds.height)
        else:
            raise ValueError("Textura sem referência espacial. Confirme a extensão exata da grade ou exporte GeoTIFF.")
        # Premultiplied alpha prevents colour bleeding at transparent boundaries.
        planes=np.concatenate([rgb*alpha,alpha[None]],axis=0)
        out=np.zeros((4,h,w),dtype=np.float32)
        for i in range(4):
            reproject(planes[i],out[i],src_transform=src_transform,src_crs=src_crs,
                      dst_transform=terrain.transform,dst_crs=terrain.crs,
                      dst_nodata=0,resampling=getattr(Resampling,method))
        a=np.clip(out[3],0,1)
        valid=(a>1e-6)&np.isfinite(terrain.elevation)
        if not valid.any():
            raise ValueError("Não há sobreposição válida entre MDE e textura.")
        rgba=np.zeros((h,w,4),dtype=np.uint8)
        for i in range(3):
            channel=np.divide(out[i],a,out=np.zeros_like(a),where=a>1e-6)
            rgba[:,:,i]=np.rint(np.clip(channel,0,255)).astype("uint8")
        rgba[:,:,3]=np.where(valid,np.rint(a*255),0).astype("uint8")
        return rgba

def write_aligned_texture(path, terrain, rgba):
    """Write the aligned preview grid as RGBA GeoTIFF, retaining CRS and affine transform."""
    h,w=terrain.elevation.shape
    if rgba.shape!=(h,w,4):
        raise ValueError("Dimensões incompatíveis.")
    with rasterio.open(path,"w",driver="GTiff",height=h,width=w,count=4,
                       dtype="uint8",crs=terrain.crs,transform=terrain.transform,
                       photometric="RGB",compress="deflate") as ds:
        ds.write(np.moveaxis(rgba,2,0))
        ds.colorinterp=(ColorInterp.red,ColorInterp.green,ColorInterp.blue,ColorInterp.alpha)

def payload(terrain, rgba=None):
    a=terrain.elevation
    m=np.isfinite(a)
    # JSON has no NaN: use null to preserve missing values.
    heights=np.where(m,a,0).ravel().tolist()
    heights=[float(v) if ok else None for v,ok in zip(heights,m.ravel())]
    return dict(rows=a.shape[0],cols=a.shape[1],elevation=heights,
                texture=rgba.reshape(-1,4).tolist() if rgba is not None else None,
                bounds=list(terrain.bounds),crs=str(terrain.crs),
                pixel_size=[abs(terrain.transform.a),abs(terrain.transform.e)],
                min=float(np.nanmin(a)),max=float(np.nanmax(a)),
                coverage=float(np.count_nonzero(rgba[:,:,3])/np.count_nonzero(m)) if rgba is not None else None,
                source=terrain.source)
