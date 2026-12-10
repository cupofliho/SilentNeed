"""Build decoration-only outlines from authoritative scoring geometry."""
import json, math
from pathlib import Path
def vertex_dist(p,a,b):
    x,y=b[0]-a[0],b[1]-a[1]
    t=min(1,max(0,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y or 1)))
    return math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)
def rdp(points,tolerance):
    if len(points)<3:return points
    index,d=max(((i,vertex_dist(p,points[0],points[-1])) for i,p in enumerate(points[1:-1],1)),key=lambda x:x[1])
    if d<tolerance:return [points[0],points[-1]]
    return rdp(points[:index+1],tolerance)[:-1]+rdp(points[index:],tolerance)
def ring(points):
    simplified=rdp(points,.00035)
    return simplified if len(simplified)>=4 else points
folder=Path(__file__).resolve().parents[1]/'public'
areas=json.loads((folder/'areas.json').read_text())
for area in areas:area['polygons']=[[ring(r) for r in p] for p in area['polygons']]
(folder/'areas-outline.json').write_text(json.dumps(areas,separators=(',',':')))
