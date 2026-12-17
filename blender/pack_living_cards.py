"""Encode the camera plates and copy their matching pose samples."""
import shutil
import subprocess
from pathlib import Path

ffmpeg = shutil.which('ffmpeg')
if not ffmpeg:
    from imageio_ffmpeg import get_ffmpeg_exe
    ffmpeg = get_ffmpeg_exe()

folder = Path('.artifacts/living-cards')
destination = Path('public/workspace')
shutil.copyfile('.artifacts/beyond/render/0168.png', folder/'0000.png')

def run(*args):
    subprocess.run([ffmpeg, '-v', 'error', '-y', *map(str, args)], check=True)

for name, reverse in [('enter', False), ('exit', True)]:
    filters = 'scale=out_color_matrix=bt709:out_range=tv'
    if reverse:
        filters = 'reverse,' + filters
    run('-framerate', 48, '-i', folder/'%04d.png', '-frames:v', 55,
        '-an', '-vf', filters, '-c:v', 'libx264', '-preset', 'fast', '-crf', 16,
        '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-g', 4, '-bf', 0,
        '-movflags', '+faststart', destination/f'living-cards-{name}.mp4')
for source, name in [('0000.png','gallery'), ('0054.png','focus')]:
    run('-i', folder/source, '-frames:v', 1, '-c:v', 'libwebp', '-lossless', 1,
        destination/f'living-cards-{name}.webp')
shutil.copyfile(folder/'track.json', 'src/workspace/livingCardsTrack.json')
