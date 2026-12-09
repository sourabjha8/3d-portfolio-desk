"""Create the visual evidence sheets from matched and motion captures."""

import json
from pathlib import Path
from statistics import mean

from PIL import Image, ImageDraw, ImageFont

from encode import EVIDENCE, LOSSLESS, crop_sheet, source_image, image_error, webp, ffmpeg


FONT_FACE = Path("C:/Windows/Fonts/segoeui.ttf")


def overview(name, plates, width=640, height=360):
    gutter = 16
    heading = 42
    rows = (len(plates) + 2) // 3
    sheet = Image.new("RGB", (3 * width + 4 * gutter, rows * (height + heading) + gutter), "#211a16")
    labels = ImageDraw.Draw(sheet)
    face = ImageFont.truetype(str(FONT_FACE), 18)
    for index, (label, image) in enumerate(plates):
        x = gutter + (width + gutter) * (index % 3)
        y = (height + heading) * (index // 3)
        labels.text((x, y + 10), label, font=face, fill="#f6e4d1")
        plate = image.copy()
        plate.thumbnail((width, height), Image.Resampling.LANCZOS)
        sheet.paste(plate, (x + (width - plate.width) // 2, y + heading - 5))
    sheet.save(EVIDENCE / name)


def timing_study():
    results = {}
    for rate in (24, 30):
        if rate == 24:
            frames = sorted((LOSSLESS / "desktop24").glob("*.png"))[16:29]
        else:
            frames = sorted((LOSSLESS / "temporal30").glob("*.png"))
        if not frames:
            continue
        directory = LOSSLESS / f"rate-{rate}"
        directory.mkdir(exist_ok=True)
        bytes_per_frame = []
        for i, path in enumerate(frames):
            frame = source_image(path).resize((960, 540), Image.Resampling.LANCZOS)
            frame.save(directory / f"{i:04}.png")
            bytes_per_frame.append(len(webp(frame, 89)))
        video = EVIDENCE / f"temporal-{rate}fps.mp4"
        ffmpeg("-framerate", rate, "-i", directory / "%04d.png",
               "-an", "-c:v", "libx264", "-crf", 18, "-pix_fmt", "yuv420p",
               "-vf", "scale=out_color_matrix=bt709:out_range=tv",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-movflags", "+faststart", video)
        results[str(rate)] = {"count": len(frames), "size": [960, 540],
                              "intervalMs": round(1000 / rate, 3),
                              "averageWebpBytesQ89": round(mean(bytes_per_frame)),
                              "totalWebpBytesQ89": sum(bytes_per_frame)}
    return results


def main():
    desktop = LOSSLESS / "desktop24"
    lossless = source_image(desktop / "0000.png")
    lossless.save(EVIDENCE / "blender-starting-frame.png")
    matched = [("Blender Cycles reference", lossless)]
    for label, path in (("Canvas 2D WebP", "canvas-starting-frame.png"),
                        ("Live Three.js High", "three-starting-frame.png")):
        file = EVIDENCE / path
        if file.is_file():
            image = source_image(file)
            if image.size != lossless.size:
                raise ValueError(f"{path} has size {image.size}, expected {lossless.size}")
            matched.append((label, image))
    overview("matched-overview.png", matched)
    crop_sheet(EVIDENCE / "matched-crops.png", matched)
    overview("motion-study.png", [
        ("0.00 s · Approved camera", lossless),
        ("2.00 s · Centered hero", source_image(desktop / "0048.png")),
        ("3.17 s · Desk props in flight", source_image(desktop / "0076.png")),
        ("4.50 s · Monitor close-up and practical light", source_image(desktop / "0108.png")),
        ("Portrait opening", source_image(LOSSLESS / "portrait-proof" / "000-00.png")),
        ("Portrait close-up", source_image(LOSSLESS / "portrait-proof" / "108-00.png")),
    ])
    data = {label: image_error(lossless, image) for label, image in matched[1:]}
    (EVIDENCE / "visual-comparison.json").write_text(json.dumps({
        "size": list(lossless.size),
        "rgbPsnrDbAgainstCycles": data,
        "samePathTemporalTest": timing_study(),
    }, indent=2) + "\n")


if __name__ == "__main__":
    main()
