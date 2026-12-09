"""Package the lossless Cycles frames for the isolated browser experiment."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from math import log10
from pathlib import Path
from statistics import mean
import subprocess

from PIL import Image, ImageChops, ImageDraw, ImageFont
import imageio_ffmpeg


ROOT = Path(__file__).resolve().parents[3]
LOSSLESS = ROOT / ".artifacts" / "rnd01" / "lossless"
MEDIA = ROOT / "experiments" / "rnd01" / "media"
EVIDENCE = ROOT / "references" / "RND01"
QUALITIES = (82, 89, 94)
REGIONS = {
    "Monitor wallpaper": (.32, .34, .54, .54),
    "Keycaps and desk mat": (.32, .82, .58, .98),
    "Wood and gradient": (.65, .83, .93, .99),
    "Yellow car": (.201, .78, .322, .87),
    "Figurine": (.102, .54, .193, .87),
    "Acrylic case": (.436, .747, .565, .848),
}


def webp(image, quality):
    stream = BytesIO()
    image.save(stream, format="WEBP", quality=quality, method=6)
    return stream.getvalue()


def source_image(path):
    with Image.open(path) as handle:
        return handle.convert("RGB")


def file_series(tag):
    return sorted((LOSSLESS / tag).glob("*.png"))


def image_error(a, b):
    hist = ImageChops.difference(a, b).histogram()
    mse = sum((level % 256) ** 2 * value for level, value in enumerate(hist)) / (a.width * a.height * 3)
    return round(10 * log10(255 ** 2 / mse), 3) if mse else None


def folder_summary(folder):
    files = sorted(folder.glob("*.webp"))
    size = [path.stat().st_size for path in files]
    return {"frames": len(files), "totalBytes": sum(size), "averageBytes": round(mean(size), 1),
            "smallestBytes": min(size), "largestBytes": max(size)}


def ffmpeg(*args):
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y", *map(str, args)],
                   check=True)


def package(tag, directory, fps, open_time, preset):
    paths = file_series(tag)
    if not paths:
        raise ValueError(f"No source frames for {tag}")
    folder = MEDIA / directory
    folder.mkdir(parents=True, exist_ok=True)
    quality = 89

    def convert(pair):
        index, path = pair
        output = folder / f"{index:04}.webp"
        if not output.exists():
            output.write_bytes(webp(source_image(path), quality))

    with ThreadPoolExecutor(max_workers=3) as workers:
        list(workers.map(convert, enumerate(paths)))
    opener = source_image(paths[0])
    (MEDIA / f"{directory}-poster.webp").write_bytes(webp(opener, 92))
    cfg = {"directory": f"./media/{directory}", "count": len(paths),
           "fps": fps, "openEnd": min(round(open_time * fps), len(paths) - 1),
           "size": list(opener.size)}
    report = {"webpQuality": quality, **folder_summary(folder),
              "posterBytes": (MEDIA / f"{directory}-poster.webp").stat().st_size}
    if preset:
        out = MEDIA / f"{directory}.mp4"
        ffmpeg("-framerate", fps, "-i", LOSSLESS / tag / "%04d.png",
               "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p",
               "-vf", "scale=out_color_matrix=bt709:out_range=tv",
               "-g", 6, "-keyint_min", 6, "-sc_threshold", 0, "-bf", 0,
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
               "-movflags", "+faststart", out)
        cfg["movie"] = f"./media/{directory}.mp4"
        report["videoBytes"] = out.stat().st_size
        report["videoKeyframeInterval"] = 6
        if directory == "desktop":
            sample_frame = EVIDENCE / "video-decoded-first.png"
            ffmpeg("-i", out, "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_range=pc",
                   "-frames:v", 1, sample_frame)
            report["videoFirstFrameRgbPsnrDb"] = image_error(opener, source_image(sample_frame))
    return cfg, report


def compare_sources():
    master_paths = file_series("quality")
    if not master_paths:
        raise ValueError("Render the 2560 × 1440 quality samples first")
    summary = []
    for width, height in ((1920, 1080), (2560, 1440)):
        reference_images = [source_image(file).resize((width, height), Image.Resampling.LANCZOS)
                            for file in master_paths]
        for quality in QUALITIES:
            encoded = [webp(frame, quality) for frame in reference_images]
            values = [image_error(frame, source_image(BytesIO(data)))
                      for frame, data in zip(reference_images, encoded)]
            summary.append({"size": [width, height], "quality": quality,
                            "averageFrameBytes": round(mean(map(len, encoded)), 1),
                            "averageRgbPsnrDb": round(mean(values), 3),
                            "samples": {file.name: {"bytes": len(data), "rgbPsnrDb": psnr}
                                        for file, data, psnr in zip(master_paths, encoded, values)}})
    return summary


def crop_sheet(output, tiles, regions=REGIONS):
    target = (265, 135)
    padding, label = 13, 27
    width = padding + (target[0] + padding) * len(tiles)
    height = label + (target[1] + label) * len(regions)
    sheet = Image.new("RGB", (width, height), "#211a16")
    text = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("C:/Windows/Fonts/segoeui.ttf", 16)
    for col, (name, image) in enumerate(tiles):
        x = padding + col * (target[0] + padding)
        text.text((x, 4), name, fill="#f6e4d1", font=font)
        for row, (region, box) in enumerate(regions.items()):
            y = label + row * (target[1] + label)
            coordinates = tuple(round(v * (image.width if i % 2 == 0 else image.height))
                                for i, v in enumerate(box))
            left, top, right, bottom = coordinates
            x_trim = max(0, (right - left - target[0]) // 2)
            y_trim = max(0, (bottom - top - target[1]) // 2)
            coordinates = (left + x_trim, top + y_trim, right - x_trim, bottom - y_trim)
            crop = image.crop(coordinates)
            sheet.paste(crop, (x, y))
            text.text((x, y + target[1] + 2), region, fill="#deb28e", font=font)
    sheet.save(output)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--desktop-tag", default="desktop24")
    parser.add_argument("--desktop-fps", type=int, default=24)
    parser.add_argument("--portrait-tag", default="portrait18")
    parser.add_argument("--portrait-fps", type=int, default=18)
    parser.add_argument("--quality", action="store_true")
    parser.add_argument("--video", action="store_true")
    parser.add_argument("--poster-only", action="store_true")
    args = parser.parse_args()
    MEDIA.mkdir(parents=True, exist_ok=True)
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    if args.poster_only:
        first = file_series(args.desktop_tag)[0]
        (MEDIA / "desktop-poster.webp").write_bytes(webp(source_image(first), 92))
        return
    desktop, stats = package(args.desktop_tag, "desktop", args.desktop_fps, 2, args.video)
    portrait_assets = file_series(args.portrait_tag)
    if portrait_assets:
        portrait, portrait_stats = package(args.portrait_tag, "portrait", args.portrait_fps, 2, False)
    else:
        portrait, portrait_stats = {}, None
        (MEDIA / "portrait-poster.webp").write_bytes(webp(source_image(file_series("portrait-proof")[0]), 92))
    report = {"desktop": stats, "portrait": portrait_stats}
    (MEDIA / "manifest.json").write_text(json.dumps({"desktop": desktop, "portrait": portrait}, indent=2) + "\n")
    if args.quality:
        report["resolutionAndQualitySamples"] = compare_sources()
        quality_master = source_image(file_series("quality")[0])
        source_1080 = quality_master.resize((1920, 1080), Image.Resampling.LANCZOS)
        samples = [("Lossless 1080p", source_1080)]
        samples += [(f"1080p · Q{q}", source_image(BytesIO(webp(source_1080, q)))) for q in QUALITIES]
        samples += [("1440p · Q89", source_image(BytesIO(webp(quality_master, 89))))]
        crop_sheet(EVIDENCE / "encoding-crops.png", samples)
    (EVIDENCE / "encoding.json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
