import sys,time,json
from scene import *
sc.render.use_persistent_data=True;sc.cycles.adaptive_threshold=.03
def go(n,spp):
    t=time.time();sc.cycles.samples=spp;sc.render.filepath='/tmp/r3d/out/'+n+'.png';bpy.ops.render.render(write_still=True);print('KARE',n,round(time.time()-t),flush=True)
bpy.context.view_layer.update()
print('PROJ',json.dumps({k:project(v) for k,v in {'C':C,'front':C+front*.2,'down':C+dn*.2,'S':S_,'E':E_,'W':W_}.items()}),flush=True)
if sys.argv[1]=='frames':
    a=[90,57,45,60,120,45,75,105];a+=[x for x in range(45,127,3) if x not in a]
    for th in a:
        if th%3==0:pose(th);go(f'f{th:03d}',28)
elif sys.argv[1]=='sling':
    pose(90);sling();go('sling',28)
else:
    loc0,rot0,l0=CO.location.copy(),CO.rotation_euler.copy(),cam.lens
    pose(75);closeup(C+np.array([0,-.035,.03]),C+np.array([-.42,-.20,.10]),70,5.6,1600,1000);go('macro',56)
    CO.location=loc0;CO.rotation_euler=rot0;cam.lens=l0;cam.dof.use_dof=False;sc.render.resolution_x,sc.render.resolution_y=1200,1120
    bare();pose(36);go('bare36',28);pose(90);go('bare90',28);sling();go('sling',28)
