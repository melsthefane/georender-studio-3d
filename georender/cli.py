import argparse
from .core import prepare_terrain,align_texture,write_aligned_texture,inspect_raster
import json

def main():
    p=argparse.ArgumentParser(description="GeoRender: reusable terrain alignment")
    sub=p.add_subparsers(dest="cmd",required=True)
    i=sub.add_parser("inspect"); i.add_argument("file")
    a=sub.add_parser("align"); a.add_argument("dem"); a.add_argument("texture"); a.add_argument("output")
    a.add_argument("--size",type=int,default=144); a.add_argument("--method",choices=["nearest","bilinear"],default="nearest")
    a.add_argument("--assume-extent",action="store_true")
    args=p.parse_args()
    if args.cmd=="inspect":
        print(json.dumps(inspect_raster(args.file),indent=2,ensure_ascii=False))
    else:
        t=prepare_terrain(args.dem,args.size)
        rgba=align_texture(args.texture,t,args.assume_extent,args.method)
        write_aligned_texture(args.output,t,rgba)
        print(f"Aligned preview saved: {args.output}")

if __name__=="__main__":
    main()
