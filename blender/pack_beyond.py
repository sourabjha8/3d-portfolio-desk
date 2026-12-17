"""Pack Beyond the Workbench after rendering. Requires FFmpeg on PATH or imageio-ffmpeg."""
import json
import shutil
import subprocess
from pathlib import Path

ffmpeg = shutil.which('ffmpeg')
if not ffmpeg:
    from imageio_ffmpeg import get_ffmpeg_exe
    ffmpeg = get_ffmpeg_exe()


def run(*args):
    return subprocess.check_output([ffmpeg, '-v', 'error', '-y', *map(str,args)])


def samples(path):
    report = run('-i',path,'-fps_mode','passthrough','-f','framemd5','-').decode()
    assert '#tb 0: 1/48' in report
    rows = [line.split(',') for line in report.splitlines() if not line.startswith('#')]
    assert all(int(row[2]) == i for i,row in enumerate(rows))
    return [row[-1] for row in rows]


folder = Path('.artifacts/beyond')
original = Path('public/workspace/workbench-focus.mp4')
track = folder / 'track.json'
count = len(json.loads(track.read_text()))-1
tail = folder / 'continuation.mp4'
movie = folder / 'combined.mp4'
run('-framerate',48,'-start_number',1,'-i',folder/'render/%04d.png','-frames:v',count,
    '-an','-c:v','libx264','-preset','fast','-crf',16,'-pix_fmt','yuv420p',
    '-vf','scale=out_color_matrix=bt709:out_range=tv','-colorspace','bt709',
    '-g',4,'-keyint_min',4,'-sc_threshold',0,'-bf',0,tail)
manifest = folder / 'concat.txt'
manifest.write_text(f"file '{original.resolve().as_posix()}'\nduration {325/48:.6f}\nfile 'continuation.mp4'\n")
run('-f','concat','-safe',0,'-i',manifest,'-c','copy','-movflags','+faststart',movie)
before = samples(original)
after = samples(movie)
assert len(before) == 325 and len(after) == 325+count
assert before == after[:325]
assert samples(tail) == after[325:]
shutil.copyfile(movie,original.with_name('beyond-workbench.mp4'))
shutil.copyfile(track,'src/workspace/beyondTrack.json')
print('Verified 325 previous frames,',count,'new frames, continuous 48 fps.')
