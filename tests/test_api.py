import unittest
from fastapi.testclient import TestClient
from app import app
from tempfile import TemporaryDirectory
from georender.demo import create_demo
class APITest(unittest.TestCase):
    def test_health(self):
        self.assertEqual(TestClient(app).get("/healthz").json(),{"status":"ok"})
    def test_hosted_upload_disabled(self):
        from unittest.mock import patch
        with patch("app.HOSTED_DEMO",True):
            c=TestClient(app)
            self.assertTrue(c.get("/api/config").json()["hosted_demo"])
            self.assertEqual(c.post("/api/terrain").status_code,403)
    def test_demo(self):
        r=TestClient(app).get("/api/demo")
        self.assertEqual(r.status_code,200);self.assertIn("elevation",r.json())
    def test_upload(self):
        with TemporaryDirectory() as d:
            p,q=create_demo(d)
            with p.open("rb") as a,q.open("rb") as b:
                r=TestClient(app).post("/api/terrain",files={"dem":("dem.tif",a),"texture":("texture.tif",b)},data={"size":80})
            self.assertEqual(r.status_code,200);self.assertGreater(r.json()["coverage"],0)
    def test_reject(self):
        r=TestClient(app).post("/api/terrain",files={"dem":("bad.exe",b"foo")})
        self.assertEqual(r.status_code,400)
