"""Create original, clearly synthetic DEM and categorical overlay for reproducible tests."""
import numpy as np
import rasterio
from rasterio.transform import from_bounds

def create_demo(folder):
    from pathlib import Path
    folder=Path(folder); folder.mkdir(parents=True,exist_ok=True)
    # Geographic location is illustrative; no real elevations are represented.
    yellow,green,blue=[231,180,93],[59,127,93],[65,130,180]
    bounds=(500000,7800000,524000,7818000)
    y,x=np.mgrid[-1:1:160j,-1:1:200j]
    z=350+900*np.exp(-((x+.24)**2+(y+.15)**2)*4)+470*np.exp(-((x-.6)**2+(y-.4)**2)*10)+60*np.sin(x*12+y*5)
    dem=folder/"demo_dem.tif"
    with rasterio.open(dem,"w",driver="GTiff",width=200,height=160,count=1,dtype="float32",crs="EPSG:31983",transform=from_bounds(*bounds,200,160)) as ds:
        ds.write(z.astype("float32"),1)
    # Different resolution and subset extent, so real geographic alignment is exercised.
    texture=folder/"demo_texture.tif"
    yy,xx=np.mgrid[0:1:90j,0:1:110j]
    rgb=np.where((yy+0.15*np.sin(xx*15)<0.35)[...,None],green,yellow)
    rgb=np.where((abs(xx-.53-.12*np.sin(yy*6))<.036)[...,None],blue,rgb)
    with rasterio.open(texture,"w",driver="GTiff",width=110,height=90,count=3,dtype="uint8",crs="EPSG:31983",transform=from_bounds(502000,7801000,523000,7817000,110,90),photometric="RGB") as ds:
        ds.write(np.moveaxis(rgb.astype("uint8"),2,0))
    return dem,texture
