"""Run after portrait_motion.py (base render, then -- phone) from project root."""
import json
import shutil
import subprocess
from pathlib import Path

exe = shutil.which('ffmpeg')
if not exe:
    from imageio_ffmpeg import get_ffmpeg_exe
    exe = get_ffmpeg_exe()

room = Path('.tmp/phone-mat-room')
phone = Path('.tmp/phone-mat-pass')
dest = Path('src/mobile')
track = phone / 'track.json'
assert len(json.loads(track.read_text())) == 169
for folder, frames in [(room,range(549)), (phone,range(168,337))]:
    for i in frames:
        if not (folder / f'{i:03}.png').is_file():
            raise FileNotFoundError(f'{folder} frame {i}')

def run(*args):
    subprocess.run([exe, '-loglevel','error','-y', *map(str,args)],check=True)

# The handset shot replaces frames 168–248 inclusive. Frame 336 is the
# returned monitor. Everything from the original 249 onward moves by 88.
movie = phone / 'journey.mp4'
run('-framerate',60,'-i',room/'%03d.png','-framerate',60,'-start_number',168,
    '-i',phone/'%03d.png','-filter_complex',
    '[0:v]split=2[a][b];[a]trim=end_frame=168,setpts=PTS-STARTPTS[first];'
    '[b]trim=start_frame=249,setpts=PTS-STARTPTS[last];'
    '[first][1:v][last]concat=n=3:v=1:a=0[full]',
    '-map','[full]','-r',60,'-an','-c:v','libx264','-crf',16,'-pix_fmt','yuv420p',
    '-g',5,'-bf',0,'-movflags','+faststart',movie)
run('-i',phone/'phone.png','-quality',93,phone/'phone.webp')
shutil.copyfile(track,dest/'phoneTrack.json')
for name in ['phone.webp','journey.mp4']:
    shutil.copyfile(phone/name,dest/name)
