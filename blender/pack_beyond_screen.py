"""Append the story and optional journey, verifying every preceding frame."""
import json
import shutil
import sys
import subprocess
from pathlib import Path

exe = shutil.which('ffmpeg')
if not exe:
    from imageio_ffmpeg import get_ffmpeg_exe
    exe = get_ffmpeg_exe()


def run(*args):
    return subprocess.check_output([exe, '-loglevel', 'error', '-y', *map(str, args)])


def hashes(path):
    data = run('-i', path, '-fps_mode', 'passthrough', '-f', 'framemd5', '-').decode()
    assert '#tb 0: 1/48' in data
    frames = [row.split(',') for row in data.splitlines() if not row.startswith('#')]
    assert all(int(row[2]) == index for index, row in enumerate(frames))
    return [row[-1] for row in frames]


def append_shot(name, original, previous, target, expected):
    folder = Path('.artifacts') / name
    track = folder / 'track.json'
    poses = json.loads(track.read_text())
    assert poses[0] == json.loads(Path(f'src/workspace/{previous}Track.json').read_text())[-1]
    tail = folder / 'travel.mp4'
    combined = folder / 'combined.mp4'
    before = hashes(original)
    count = len(poses)-1
    scale = 'scale=out_color_matrix=bt709:out_range=tv'
    filters = ['-vf', scale]
    if name == 'beyond-screen':
        # Matched passes dissolve the old stationery on the way to the pegboard.
        filters = ['-framerate', 48, '-i', folder/'original/%04d.png', '-filter_complex',
                   "[0:v][1:v]blend=all_expr='A+(B-A)*(1+cos(PI*min(1,N/32)))/2':repeatlast=0," + scale]
    run('-framerate', 48, '-i', folder/'render/%04d.png', *filters,
        '-frames:v', count, '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', 16,
        '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-g', 4, '-keyint_min', 4,
        '-sc_threshold', 0, '-bf', 0, tail)
    manifest = folder / 'concat.txt'
    manifest.write_text(f"file '{original.resolve().as_posix()}'\nduration {len(before)/48:.6f}\nfile 'travel.mp4'\n")
    run('-f', 'concat', '-safe', 0, '-i', manifest, '-c', 'copy', '-movflags', '+faststart', combined)
    after = hashes(combined)
    assert len(before) == expected and len(after) == len(before) + count
    assert after == before + hashes(tail)
    shutil.copyfile(track, f'src/workspace/{target}Track.json')
    if name == 'beyond-screen':
        shutil.copyfile(folder / f'render/{count:04}.png', 'public/workspace/pegboard.png')
    print(f'Confirmed {len(before)} unchanged frames and {count} camera frames.')
    return combined


if 'finale' in sys.argv:
    # Extend the validated journey export without re-encoding any earlier shot.
    movie = append_shot('finale', Path('public/workspace/beyond-screen.mp4'), 'journey', 'finale', 869)
    shutil.copyfile(movie, 'public/workspace/full-circle.mp4')
else:
    movie = append_shot('beyond-screen', Path('public/workspace/monitor-showcase.mp4'), 'monitor', 'story', 613)
    if 'journey' in sys.argv:
        movie = append_shot('journey', movie, 'story', 'journey', 757)
    shutil.copyfile(movie, 'public/workspace/beyond-screen.mp4')
