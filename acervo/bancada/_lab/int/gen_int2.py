import os, sys, time, json
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
os.environ['PYTORCH_CUDA_ALLOC_CONF'] = 'expandable_segments:True'
os.environ['ATTN_BACKEND'] = 'xformers'
import torch
from PIL import Image

# uso: python gen_int2.py <imagem.png> <saida.glb> [decim]
IMG = sys.argv[1]
SAIDA = sys.argv[2]
DECIM = int(sys.argv[3]) if len(sys.argv) > 3 else 150000

t0 = time.time()
from trellis2.pipelines import Trellis2ImageTo3DPipeline
pipe = Trellis2ImageTo3DPipeline.from_pretrained('/workspace/t2ckpt')
pipe.rembg_model = None   # a imagem já vem recortada (rembg local); o RMBG-2.0 da BRIA está gated
pipe.cuda()
torch.cuda.synchronize(); print('[1] pipeline', round(time.time()-t0,1), flush=True)

t1 = time.time()
im = Image.open(IMG).convert('RGBA')
# assinaturas dos amostradores mudam entre versões: usa o padrão do pipeline
res = pipe.run(im, seed=1)
print('[2] gerou', round(time.time()-t1,1), flush=True)

t2 = time.time()
import o_voxel
malha = res[0] if isinstance(res, list) else res
glb = o_voxel.postprocess.to_glb(
    vertices=malha.vertices, faces=malha.faces,
    attr_volume=malha.attrs, coords=malha.coords, attr_layout=malha.layout,
    voxel_size=malha.voxel_size,
    aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
    decimation_target=DECIM, texture_size=2048,
    remesh=True, remesh_band=1, remesh_project=0, verbose=False)
glb.export(SAIDA, extension_webp=True)
vram = torch.cuda.max_memory_allocated() / 1e9
print(json.dumps({'ok': os.path.basename(SAIDA), 'bytes': os.path.getsize(SAIDA),
                  'seg': round(time.time() - t2, 1), 'vram_gb': round(vram, 2),
                  'img': os.path.basename(IMG)}), flush=True)
