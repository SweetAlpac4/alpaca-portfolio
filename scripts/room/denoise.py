"""Denoise the illumination atlas with Blender's OpenImageDenoise compositor."""
import bpy, numpy as np, os
from pathlib import Path
cache = Path('node_modules/.cache/room-bake')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 1
scene.render.resolution_x = scene.render.resolution_y = 1
scene.render.resolution_percentage = 100
scene.render.threads_mode = 'FIXED'
scene.render.threads = 4
camera = bpy.data.objects.new('Bake compositor camera', bpy.data.cameras.new('Camera'))
scene.collection.objects.link(camera)
scene.camera = camera
scene.view_settings.view_transform = 'Raw'
scene.use_nodes = True
tree = scene.node_tree
tree.nodes.clear()
source = tree.nodes.new('CompositorNodeImage')
denoise = tree.nodes.new('CompositorNodeDenoise')
output = tree.nodes.new('CompositorNodeOutputFile')
output.base_path = str(cache.resolve())
output.format.file_format = 'OPEN_EXR'
output.format.color_depth = '32'
tree.links.new(source.outputs['Image'], denoise.inputs['Image'])
tree.links.new(denoise.outputs['Image'], output.inputs[0])
for mode in ('day', 'night'):
    encoded = np.load(cache / f'{mode}.npy')
    rgb = (encoded.astype(np.float32) / 255) ** 2 * 4
    h,w,_ = rgb.shape
    data = np.ones((h,w,4),np.float32)
    data[:,:,:3] = rgb[::-1]
    image = bpy.data.images.new(mode, width=w, height=h, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(data.reshape(-1))
    image.update()
    source.image = image
    output.file_slots[0].path = f'denoised-{mode}-'
    bpy.ops.render.render()
    result = bpy.data.images.load(str((cache / f'denoised-{mode}-0001.exr').resolve()), check_existing=False)
    pixels = np.empty(h*w*4,np.float32)
    result.pixels.foreach_get(pixels)
    clean = pixels.reshape(h,w,4)[::-1,:,:3]
    np.save(cache / f'{mode}.npy', (np.sqrt(np.clip(clean/4,0,1))*255+.5).astype(np.uint8))
    bpy.data.images.remove(result)
    bpy.data.images.remove(image)
    print(f'DENOISED {mode}',flush=True)
os._exit(0)
