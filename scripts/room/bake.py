"""Bake original room geometry with Blender Cycles; no reference-site assets used.
Run with the optional bpy 4.3 tooling environment after export.mjs.
"""
import bpy
import numpy as np
import json, math, os, sys
from pathlib import Path
from mathutils import Vector

cache = Path('node_modules/.cache/room-bake')
meta = json.loads((cache / 'mesh.json').read_text())
v = np.fromfile(cache / 'vertices.bin', dtype=np.float32).reshape(-1, 11)[:meta['count']]
uv = np.fromfile(cache / 'uv.bin', dtype=np.float32).reshape(-1, 2)
assert len(uv) == len(v) == meta['count']
triangles = np.arange(len(v), dtype=np.int32).reshape(-1, 3)
cross = np.cross(v[triangles[:,1],:3] - v[triangles[:,0],:3], v[triangles[:,2],:3] - v[triangles[:,0],:3])
valid = (np.linalg.norm(cross, axis=1) > 1e-10) & (v[triangles[:,0],8] != 32)
triangles = triangles[valid]
cross = cross[valid]
reverse = np.sum(cross * v[triangles[:,0],3:6], axis=1) < 0
triangles[reverse] = triangles[reverse][:,[0,2,1]]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = int(os.environ.get('ROOM_BAKE_SAMPLES', '96'))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 4
scene.render.threads_mode = 'FIXED'
scene.render.threads = min(6, os.cpu_count() or 4)
scene.render.bake.margin = 3
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False
scene.render.bake.use_clear = True

mesh = bpy.data.meshes.new('Alpi room')
mesh.from_pydata(v[:,:3].tolist(), [], triangles.tolist())
mesh.update()
obj = bpy.data.objects.new('Alpi room', mesh)
scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
for polygon in mesh.polygons: polygon.use_smooth = True
mesh.normals_split_custom_set(v[triangles.reshape(-1),3:6].tolist())
layer = mesh.uv_layers.new(name='BakedLighting')
loops = uv[triangles.reshape(-1)].copy()
loops[:,1] = 1.0 - loops[:,1]
layer.data.foreach_set('uv', loops.reshape(-1))
image = bpy.data.images.new('Lighting', width=meta['size'], height=meta['size'], float_buffer=True)
image.colorspace_settings.name = 'Non-Color'

emissions = []
for i, rgb in enumerate(meta['colors']):
    mat = bpy.data.materials.new(f'Material {i}')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get('Principled BSDF')
    color = [(c / 255) ** 2.2 for c in rgb]
    bsdf.inputs['Base Color'].default_value = (*color,1)
    bsdf.inputs['Roughness'].default_value = .85
    bsdf.inputs['Specular IOR Level'].default_value = 0
    if i == 18:
        bsdf.inputs['Emission Color'].default_value = (1,.57,.20,1)
        emissions.append(bsdf.inputs['Emission Strength'])
    node = nodes.new('ShaderNodeTexImage')
    node.image = image
    nodes.active = node
    obj.data.materials.append(mat)
mesh.polygons.foreach_set('material_index', v[triangles[:,0],8].astype(np.int32))

def area(name, position, target, size):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'DISK'
    light.size = size
    ob = bpy.data.objects.new(name, light)
    scene.collection.objects.link(ob)
    ob.location = position
    ob.rotation_euler = (Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    return light

# Geometry uses Y-up. Blender light orientation is set explicitly in that basis.
window = area('Window softbox', (-6,4.5,1), (0,1,0), 3.0)
ceiling = area('Open ceiling bounce', (0,7,1), (0,0,0), 6.0)
fill = area('Front fill', (3,4.5,6), (0,1,0), 5.0)
scene.world = bpy.data.worlds.new('Room environment')
scene.world.use_nodes = True
world = scene.world.node_tree.nodes.get('Background')

modes = sys.argv[1:] or ['day','night']
for mode in modes:
    night = mode == 'night'
    window.energy = 170 if night else 850
    window.color = (.44,.63,1) if night else (1,.82,.61)
    ceiling.energy = 45 if night else 350
    ceiling.color = (.51,.65,1) if night else (1,.94,.83)
    fill.energy = 22 if night else 100
    fill.color = (.52,.65,.92) if night else (.88,.94,1)
    world.inputs['Color'].default_value = (.28,.38,.60,1) if night else (.72,.78,.85,1)
    world.inputs['Strength'].default_value = .12 if night else .35
    for emission in emissions: emission.default_value = 16 if night else 6
    print(f'BAKE {mode}: {len(triangles)} triangles, {meta["size"]}px, {scene.cycles.samples} samples', flush=True)
    bpy.ops.object.bake(type='DIFFUSE')
    pixels = np.empty(meta['size']*meta['size']*4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(meta['size'],meta['size'],4)[::-1,:,:3]
    # RGBM-like fixed range, decoded in GLSL as pow(rgb,2)*4.
    encoded = (np.sqrt(np.clip(pixels/4,0,1))*255+.5).astype(np.uint8)
    np.save(cache / f'{mode}.npy', encoded)
    print(f'SAVED {mode}; max irradiance {float(pixels.max()):.3f}', flush=True)
print('BAKE COMPLETE', flush=True)
# bpy's embedded teardown can segfault on some Linux drivers after a valid bake.
os._exit(0)
