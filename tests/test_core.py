import tempfile
import unittest
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_bounds
from georender.core import *
from georender.demo import create_demo

class GeoTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.root=Path(self.temp.name)
        self.dem,self.texture=create_demo(self.root)
        self.t=prepare_terrain(self.dem,80)
    def tearDown(self): self.temp.cleanup()
    def texture_file(self,name,bounds,crs,color=(255,0,0),alpha=None):
        path=self.root/name
        data=np.tile(np.array(color,dtype="uint8")[:,None,None],(1,20,20))
        if alpha is not None:data=np.concatenate([data,np.full((1,20,20),alpha,dtype="uint8")])
        with rasterio.open(path,"w",driver="GTiff",width=20,height=20,count=len(data),dtype="uint8",transform=from_bounds(*bounds,20,20),crs=crs,photometric="RGB") as ds:ds.write(data)
        return path
    def test_grid(self):
        self.assertEqual(self.t.elevation.shape,(64,80))
        self.assertEqual(tuple(self.t.bounds),(500000,7800000,524000,7818000))
    def test_rgb_as_dem(self):
        with self.assertRaisesRegex(ValueError,"banda"):prepare_terrain(self.texture)
    def test_alignment_partial(self):
        a=align_texture(self.texture,self.t)
        self.assertEqual(a.shape,(64,80,4))
        self.assertEqual(int(a[0,0,3]),0)
        self.assertGreater(np.count_nonzero(a[:,:,3]),0)
        self.assertTrue(set(map(tuple,a[a[:,:,3]>0,:3])).issubset({(231,180,93),(59,127,93),(65,130,180)}))
    def test_different_crs(self):
        from rasterio.warp import transform_bounds
        b=transform_bounds(self.t.crs,"EPSG:4326",*self.t.bounds)
        p=self.texture_file("other.tif",b,"EPSG:4326")
        a=align_texture(p,self.t)
        self.assertGreater(np.count_nonzero(a[:,:,3])/a[:,:,3].size,.95)
    def test_no_overlap(self):
        p=self.texture_file("distant.tif",(0,0,1000,1000),self.t.crs)
        with self.assertRaisesRegex(ValueError,"sobreposição"):align_texture(p,self.t)
    def test_unreferenced(self):
        p=self.texture_file("no_crs.tif",(0,0,20,20),None)
        with self.assertRaisesRegex(ValueError,"referência"):align_texture(p,self.t)
        self.assertTrue((align_texture(p,self.t,True)[:,:,3]==255).all())
    def test_export(self):
        a=align_texture(self.texture,self.t)
        dest=self.root/"aligned.tif";write_aligned_texture(dest,self.t,a)
        with rasterio.open(dest) as ds:
            self.assertEqual(ds.crs,self.t.crs); self.assertEqual(ds.transform,self.t.transform)
            np.testing.assert_array_equal(ds.read(),np.moveaxis(a,2,0))
    def test_nodata(self):
        path=self.root/"nodata.tif"
        with rasterio.open(self.dem) as ds:
            meta=ds.meta.copy();meta["nodata"]=-9999;data=ds.read(1)
        data[:60,:60]=-9999
        with rasterio.open(path,"w",**meta) as ds:ds.write(data,1)
        t=prepare_terrain(path,80); self.assertTrue(np.isnan(t.elevation[0,0]))
        self.assertIsNone(payload(t)["elevation"][0])
    def test_alpha(self):
        p=self.texture_file("alpha.tif",self.t.bounds,self.t.crs,alpha=128)
        a=align_texture(p,self.t,method="bilinear")
        self.assertEqual(int(a[20,20,3]),128)
        self.assertEqual(tuple(a[20,20,:3]),(255,0,0))
if __name__=="__main__":unittest.main()
