from pathlib import Path
from tempfile import TemporaryDirectory
from functools import lru_cache
import secrets
import os
from fastapi import FastAPI, File, Form, UploadFile, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from georender.core import prepare_terrain,align_texture,payload
from georender.demo import create_demo

BASE=Path(__file__).resolve().parent
app=FastAPI(title="GeoRender Studio 3D",version="0.6.2",docs_url=None,redoc_url=None)
app.mount("/assets",StaticFiles(directory=BASE/"web"),name="assets")
LIMIT=100*1024*1024
HOSTED_DEMO=os.getenv("GEORENDER_HOSTED_DEMO","0")=="1"
ALLOWED={".tif",".tiff",".png",".jpg",".jpeg"}

@app.middleware("http")
async def local_api(request:Request,call_next):
    if request.method=="POST":
        if HOSTED_DEMO:
            return JSONResponse({"detail":"Demonstração pública: importação de arquivos disponível na versão local."},status_code=403)
        origin=request.headers.get("origin")
        host=request.headers.get("host")
        if origin and origin not in {"http://"+str(host), "https://"+str(host)}:
            return JSONResponse({"detail":"Origem não autorizada."},status_code=403)
        try:
            length=int(request.headers.get("content-length","0") or 0)
            if length<0: raise ValueError("negative length")
        except ValueError:
            return JSONResponse({"detail":"Content-Length inválido."},status_code=400)
        if length>LIMIT*2+1024*1024:
            return JSONResponse({"detail":"Upload excede o limite."},status_code=413)
    return await call_next(request)

@app.get("/")
def index():
    return FileResponse(BASE/"web"/"index.html")

@app.get("/sw.js")
def service_worker():
    return FileResponse(BASE/"web"/"sw.js",media_type="application/javascript",headers={"Cache-Control":"no-cache"})

@app.get("/healthz")
def health():
    return {"status":"ok"}

@app.get("/api/config")
def config():
    return {"hosted_demo":HOSTED_DEMO}

@app.get("/api/demo")
@lru_cache(maxsize=1)
def demo():
    with TemporaryDirectory() as tmp:
        dem,tex=create_demo(tmp); t=prepare_terrain(dem)
        return payload(t,align_texture(tex,t))

async def save(upload,folder):
    ext=Path(upload.filename or "").suffix.lower()
    if ext not in ALLOWED: raise ValueError("Formato não permitido.")
    path=Path(folder)/(secrets.token_hex(8)+ext)
    total=0
    with path.open("wb") as f:
        while data:=await upload.read(1024*1024):
            total+=len(data)
            if total>LIMIT: raise ValueError("Arquivo acima de 100 MB.")
            f.write(data)
    return path

@app.post("/api/terrain")
async def terrain(dem:UploadFile=File(...),texture:UploadFile|None=File(None),
                  assume_extent:bool=Form(False),method:str=Form("nearest"),size:int=Form(144)):
    try:
        with TemporaryDirectory() as tmp:
            p=await save(dem,tmp); t=prepare_terrain(p,size)
            t.source["name"]=Path(dem.filename or "MDE").name
            rgba=None
            if texture and texture.filename:
                p=await save(texture,tmp); rgba=align_texture(p,t,assume_extent,method)
            return payload(t,rgba)
    except (ValueError,OSError) as exc:
        raise HTTPException(400,str(exc)) from exc
    except Exception as exc:
        from rasterio.errors import RasterioError
        if isinstance(exc,RasterioError):
            raise HTTPException(400,"Não foi possível ler ou reprojetar o raster. Verifique formato e georreferenciamento.") from exc
        raise
