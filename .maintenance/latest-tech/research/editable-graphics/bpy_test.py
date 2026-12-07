import bpy, bmesh, sys, time
t0=time.time()
args=sys.argv[sys.argv.index("--")+1:]
kind=args[0]; n=int(args[1]) if len(args)>1 else 0
bpy.ops.wm.read_factory_settings(use_empty=True)
def cyl(r,h,x,y):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=h,location=(x,y,0)); return bpy.context.object
if kind=="flange":
    bpy.ops.mesh.primitive_cube_add(size=1); p=bpy.context.object; p.scale=(4,2,0.4); bpy.ops.object.transform_apply(scale=True)
    cs=[cyl(0.5,1,0,0)]+[cyl(0.25,1,x,y) for x,y in [(-1.4,-.5),(-1.4,.5),(1.4,-.5),(1.4,.5)]]
else:
    bpy.ops.mesh.primitive_cube_add(size=1); p=bpy.context.object; p.scale=(20,20,0.5); bpy.ops.object.transform_apply(scale=True)
    cs=[cyl(0.2,2,-9.5+i,-9.5+j) for i in range(n) for j in range(n)]
bpy.ops.object.select_all(action='DESELECT')
for c in cs: c.select_set(True)
bpy.context.view_layer.objects.active=cs[0]; bpy.ops.object.join(); cut=bpy.context.object
m=p.modifiers.new("b","BOOLEAN"); m.operation='DIFFERENCE'; m.object=cut; m.solver=args[2] if len(args)>2 else 'EXACT'
bpy.context.view_layer.objects.active=p; t1=time.time(); bpy.ops.object.modifier_apply(modifier="b"); t2=time.time()
bpy.data.objects.remove(cut)
bm=bmesh.new(); bm.from_mesh(p.data)
nm=sum(1 for e in bm.edges if not e.is_manifold); vol=bm.calc_volume()
bpy.ops.export_scene.gltf(filepath=f"bpy_{kind}{n}.glb", export_format='GLB')
print(f"RESULT kind={kind} n={n} bool={t2-t1:.3f}s total_in_script={time.time()-t0:.3f}s V={len(bm.verts)} nonmanifold_edges={nm} vol={vol:.3f}")
