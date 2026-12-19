#!/usr/bin/env python3
"""Regenerate narration with Magpie's Gemini 3.8 Flash TTS + high-fidelity mastering.

Usage:
  python3 scripts/build_audio_gemini.py                 # all 20 clips
  python3 scripts/build_audio_gemini.py welcome.m4a     # selected clips

The script talks to the local Magpie gateway (default:
http://127.0.0.1:3425/v1/audio/speech), requests raw PCM WAV, caches raw
takes under /tmp, then reuses the project's 48 kHz stereo mastering and
scene-chime pipeline from build_audio.py.
"""

from __future__ import annotations

import json
import os
import re
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
import build_audio as base  # noqa: E402


ROOT = SCRIPT_DIR.parent
OUT_DIR = ROOT / "public" / "audio"
GATEWAY_URL = os.environ.get("MAGPIE_TTS_URL", "http://127.0.0.1:3425/v1/audio/speech")
MODEL = "litellm/free/gemini-3.8-flash-tts"
VOICE = os.environ.get("XINGYA_TTS_VOICE", "Sulafat")
ATEMPO = "0.92"
CACHE_DIR = Path(os.environ.get("XINGYA_TTS_CACHE", "/tmp/xingya-gemini-tts-cache"))
FORCE = os.environ.get("XINGYA_TTS_FORCE", "0") == "1"

STYLE_INSTRUCTIONS = (
    "请用非常温柔、亲切、有微笑感的小学老师语气，慢慢地说给一到六年级的小朋友听，"
    "每句话之间自然停顿一下，吐字清晰，不要急促，像面对面陪孩子学习一样。"
)

SPEECH_PRE = f"atempo={ATEMPO},{base.SPEECH_PRE}"


def spoken_text(text: str) -> str:
    cleaned = re.sub(r"\[\[slnc \d+\]\]", " ", text)
    return re.sub(r"\s+", " ", cleaned).strip()


def request_tts(text: str) -> bytes:
    payload = json.dumps(
        {
            "model": MODEL,
            "input": spoken_text(text),
            "voice": VOICE,
            "response_format": "pcm",
            "instructions": STYLE_INSTRUCTIONS,
        },
        ensure_ascii=False,
    ).encode("utf-8")
    request = urllib.request.Request(
        GATEWAY_URL,
        data=payload,
        headers={
            "Authorization": "Bearer magpie",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=180) as response:
            body = response.read()
            content_type = response.headers.get("Content-Type", "")
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", "replace")[:400]
        raise RuntimeError(f"TTS HTTP {error.code}: {detail}") from error
    except Exception as error:
        raise RuntimeError(f"TTS request failed: {error}") from error

    if not body.startswith(b"RIFF") or len(body) < 4000:
        preview = body.decode("utf-8", "replace")[:400]
        raise RuntimeError(f"TTS returned no WAV audio (content-type={content_type}): {preview}")
    return body


def get_raw_audio(filename: str, text: str) -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    stem = filename.replace(".m4a", "")
    raw = CACHE_DIR / f"{stem}.wav"
    if raw.exists() and raw.stat().st_size > 10000 and not FORCE:
        return raw

    last_error: Exception | None = None
    attempts = int(os.environ.get("XINGYA_TTS_ATTEMPTS", "4"))
    for attempt in range(1, attempts + 1):
        try:
            print(f"  requesting {filename} (attempt {attempt})…", flush=True)
            audio = request_tts(text)
            raw.write_bytes(audio)
            return raw
        except Exception as error:
            last_error = error
            if attempt < attempts:
                # Free-tier quota / rate-limit errors need a longer cool-down.
                base_wait = int(os.environ.get("XINGYA_TTS_RETRY_BASE", "20")) if "429" in str(error) else 4
                delay = min(90, base_wait * attempt)
                print(f"  retrying {filename} in {delay}s…", flush=True)
                time.sleep(delay)
    raise RuntimeError(f"无法生成 {filename}：{last_error}")


def measure_loudness(source: Path) -> dict[str, str]:
    result = base.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(source),
            "-af",
            f"{SPEECH_PRE},loudnorm=I={base.TARGET_I}:TP={base.TARGET_TP}:LRA={base.TARGET_LRA}:print_format=json",
            "-f",
            "null",
            "-",
        ]
    )
    blocks = re.findall(r"\{\s*\"input_i\"[\s\S]*?\}", result.stderr)
    if not blocks:
        raise RuntimeError(f"无法读取响度测量结果：{source.name}")
    return json.loads(blocks[-1])


def master_voice(source: Path, destination: Path) -> None:
    stats = measure_loudness(source)
    loudnorm = (
        f"loudnorm=I={base.TARGET_I}:TP={base.TARGET_TP}:LRA={base.TARGET_LRA}:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    base.run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(source),
            "-af",
            f"{SPEECH_PRE},{loudnorm}",
            "-ar",
            str(base.SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(destination),
        ]
    )


def probe_duration(path: Path) -> float:
    result = base.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "csv=p=0",
            str(path),
        ]
    )
    return float(result.stdout.strip())


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    selected = [arg for arg in sys.argv[1:] if arg.endswith(".m4a")]
    # Lesson audio is composed from the four per-slide narrations; use
    # scripts/build_slide_audio_gemini.py for lesson clips.
    targets = selected or [name for name in base.TRANSCRIPTS if name not in base.LESSON_SLIDE_KEYS]
    print(f"Gemini TTS: model={MODEL} voice={VOICE} atempo={ATEMPO} clips={len(targets)}")
    if not selected:
        print("提示：课程音频（含逐页同步讲解）请运行 scripts/build_slide_audio_gemini.py")

    with tempfile.TemporaryDirectory(prefix="xingya-gemini-", dir="/tmp") as tmp:
        tmp_dir = Path(tmp)
        for filename in targets:
            text = base.TRANSCRIPTS[filename]
            stem = filename.replace(".m4a", "")
            raw = get_raw_audio(filename, text)
            raw_duration = probe_duration(raw)

            raw48 = tmp_dir / f"{stem}-raw48.wav"
            base.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(raw),
                    "-ar",
                    str(base.SAMPLE_RATE),
                    "-ac",
                    "1",
                    "-c:a",
                    "pcm_s16le",
                    str(raw48),
                ]
            )

            mastered = tmp_dir / f"{stem}-mastered.wav"
            final_wav = tmp_dir / f"{stem}-final.wav"
            output = OUT_DIR / filename
            master_voice(raw48, mastered)

            chime_path: Path | None = None
            if filename in base.CHIMES:
                duration, notes = base.CHIMES[filename]
                chime_path = tmp_dir / f"{stem}-chime.wav"
                base.write_chime(chime_path, duration, notes)

            base.apply_scene_audio(mastered, final_wav, chime_path)
            base.encode_aac(final_wav, output)
            print(
                f"{filename}: raw={raw_duration:.2f}s final={probe_duration(output):.2f}s "
                f"{output.stat().st_size / 1024:.1f} KB",
                flush=True,
            )


if __name__ == "__main__":
    main()
