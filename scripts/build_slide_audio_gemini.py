#!/usr/bin/env python3
"""Build per-slide narration + composed full-lesson narration with Gemini TTS.

Each of the 40 knowledge slides gets a short narration clip that follows the
slide's animation step by step. The 10 full-lesson clips are then composed from
their four slide clips (with a short pause between segments), so the full
lesson narration matches the four animations in order.

Usage:
  python3 scripts/build_slide_audio_gemini.py                      # all 40 slides + 10 lessons
  python3 scripts/build_slide_audio_gemini.py lesson-posture.m4a   # one lesson
  python3 scripts/build_slide_audio_gemini.py slide-posture-1.m4a  # one slide (no recompose)
"""

from __future__ import annotations

import json
import os
import sys
import tempfile
import time
import wave
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
import build_audio as base  # noqa: E402
import build_audio_gemini as gemini  # noqa: E402


ROOT = SCRIPT_DIR.parent
OUT_DIR = ROOT / "public" / "audio"
TIMINGS_FILE = ROOT / "src" / "data" / "slideNarrationTimings.json"
GAP_SECONDS = 0.55

gemini.CACHE_DIR = Path(os.environ.get("XINGYA_SLIDE_TTS_CACHE", "/tmp/xingya-slide-tts-cache"))


def slide_filename(key: str) -> str:
    return f"{key}.m4a"


def build_slide(key: str, tmp_dir: Path) -> tuple[Path, float]:
    """Generate one slide clip, returning (final mono wav, duration seconds)."""
    filename = slide_filename(key)
    text = base.SLIDE_TRANSCRIPTS[key]
    stem = key
    raw = gemini.get_raw_audio(filename, text)
    raw_duration = gemini.probe_duration(raw)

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
    gemini.master_voice(raw48, mastered)
    base.apply_scene_audio(mastered, final_wav, None)
    base.encode_aac(final_wav, output)

    with wave.open(str(final_wav), "rb") as wav:
        duration = wav.getnframes() / wav.getframerate()
    print(
        f"{filename}: raw={raw_duration:.2f}s final={duration:.2f}s {output.stat().st_size / 1024:.1f} KB",
        flush=True,
    )
    return final_wav, duration


def try_build_slide(key: str, tmp_dir: Path) -> tuple[Path, float] | None:
    try:
        return build_slide(key, tmp_dir)
    except Exception as error:  # noqa: BLE001 - keep going and retry in the next pass
        print(f"  ! {slide_filename(key)}: {error}", flush=True)
        return None


def write_timings(timings: dict) -> None:
    TIMINGS_FILE.parent.mkdir(parents=True, exist_ok=True)
    TIMINGS_FILE.write_text(
        json.dumps(timings, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )


def compose_lesson(slide_wavs: list[Path], destination_wav: Path) -> float:
    """Concatenate slide WAVs with silence gaps, returning the exact duration."""
    total_frames = 0
    silence_frames = int(round(base.SAMPLE_RATE * GAP_SECONDS))
    with wave.open(str(destination_wav), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(base.SAMPLE_RATE)
        for index, path in enumerate(slide_wavs):
            with wave.open(str(path), "rb") as wav:
                if (
                    wav.getframerate() != base.SAMPLE_RATE
                    or wav.getnchannels() != 1
                    or wav.getsampwidth() != 2
                ):
                    raise RuntimeError(f"逐页音频格式不一致：{path.name}")
                frames = wav.readframes(wav.getnframes())
                if index > 0:
                    out.writeframes(b"\x00\x00" * silence_frames)
                    total_frames += silence_frames
                out.writeframes(frames)
                total_frames += wav.getnframes()
    return total_frames / base.SAMPLE_RATE


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    args = [arg.strip() for arg in sys.argv[1:] if arg.strip()]
    selected_lessons: dict[str, list[str]] = {}
    selected_slides: list[str] = []

    if not args:
        selected_lessons = dict(base.LESSON_SLIDE_KEYS)
    else:
        for arg in args:
            stem = arg[:-4] if arg.endswith(".m4a") else arg
            if f"{stem}.m4a" in base.LESSON_SLIDE_KEYS:
                lesson_file = f"{stem}.m4a"
                selected_lessons[lesson_file] = base.LESSON_SLIDE_KEYS[lesson_file]
            elif stem in base.SLIDE_TRANSCRIPTS:
                selected_slides.append(stem)
            elif f"lesson-{stem}.m4a" in base.LESSON_SLIDE_KEYS:
                lesson_file = f"lesson-{stem}.m4a"
                selected_lessons[lesson_file] = base.LESSON_SLIDE_KEYS[lesson_file]
            else:
                raise SystemExit(f"未知的课程或逐页音频：{arg}")

    print(
        f"Gemini slide TTS: model={gemini.MODEL} voice={gemini.VOICE} atempo={gemini.ATEMPO} "
        f"lessons={len(selected_lessons)} slides={len(selected_slides)}",
        flush=True,
    )

    timings = {
        "gap": GAP_SECONDS,
        "clips": {},
        "lessons": {},
    }
    if TIMINGS_FILE.exists():
        try:
            timings.update(json.loads(TIMINGS_FILE.read_text(encoding="utf-8")))
        except Exception:
            pass
    timings["gap"] = GAP_SECONDS

    passes = max(1, int(os.environ.get("XINGYA_TTS_PASSES", "1")))
    pass_wait = max(0, int(os.environ.get("XINGYA_TTS_PASS_WAIT", "45")))
    gap_wait = max(0.0, float(os.environ.get("XINGYA_TTS_GAP", "0")))
    max_failures = max(1, int(os.environ.get("XINGYA_TTS_MAX_FAILS", "3")))

    with tempfile.TemporaryDirectory(prefix="xingya-slide-", dir="/tmp") as tmp:
        tmp_dir = Path(tmp)
        pending_lessons = dict(selected_lessons)
        pending_slides = list(selected_slides)
        pass_index = 0

        while (pending_lessons or pending_slides) and pass_index < passes:
            pass_index += 1
            if pass_index > 1:
                print(
                    f"第 {pass_index} 轮重试：剩余课程 {len(pending_lessons)} 节、单页 {len(pending_slides)} 段，等待 {pass_wait}s…",
                    flush=True,
                )
                time.sleep(pass_wait)

            still_pending_lessons: dict[str, list[str]] = {}
            consecutive_failures = 0
            cooled_down = False
            for lesson_file, slide_keys in pending_lessons.items():
                if cooled_down:
                    still_pending_lessons[lesson_file] = slide_keys
                    continue
                slide_wavs: list[Path] = []
                durations: list[float] = []
                missing = False
                for key in slide_keys:
                    result = try_build_slide(key, tmp_dir)
                    if result is None:
                        missing = True
                        consecutive_failures += 1
                        if consecutive_failures >= max_failures:
                            print(
                                f"连续 {consecutive_failures} 次被限流，提前结束本轮，等待 {pass_wait}s 后重试…",
                                flush=True,
                            )
                            cooled_down = True
                            break
                        continue
                    consecutive_failures = 0
                    wav, duration = result
                    slide_wavs.append(wav)
                    durations.append(duration)
                    timings["clips"][slide_filename(key)] = round(duration, 2)
                    if gap_wait:
                        time.sleep(gap_wait)

                if missing or len(slide_wavs) < len(slide_keys):
                    still_pending_lessons[lesson_file] = slide_keys
                    continue

                lesson_wav = tmp_dir / f"{lesson_file[:-4]}-composed.wav"
                total = compose_lesson(slide_wavs, lesson_wav)
                output = OUT_DIR / lesson_file
                base.encode_aac(lesson_wav, output)
                starts: list[float] = []
                cursor = 0.0
                for duration in durations:
                    starts.append(round(cursor, 2))
                    cursor += duration + GAP_SECONDS
                timings["lessons"][lesson_file] = {
                    "duration": round(total, 2),
                    "starts": starts,
                    "slides": [slide_filename(key) for key in slide_keys],
                }
                print(
                    f"{lesson_file}: composed {len(slide_keys)} slides, total={total:.2f}s "
                    f"{output.stat().st_size / 1024:.1f} KB",
                    flush=True,
                )
            pending_lessons = still_pending_lessons

            still_pending_slides: list[str] = []
            for key in pending_slides:
                if cooled_down:
                    still_pending_slides.append(key)
                    continue
                result = try_build_slide(key, tmp_dir)
                if result is None:
                    still_pending_slides.append(key)
                    consecutive_failures += 1
                    if consecutive_failures >= max_failures:
                        print(
                            f"连续 {consecutive_failures} 次被限流，提前结束本轮，等待 {pass_wait}s 后重试…",
                            flush=True,
                        )
                        cooled_down = True
                    continue
                consecutive_failures = 0
                timings["clips"][slide_filename(key)] = round(result[1], 2)
                if gap_wait:
                    time.sleep(gap_wait)
            pending_slides = still_pending_slides

            write_timings(timings)

        if pending_lessons or pending_slides:
            raise SystemExit(
                f"仍有 {len(pending_lessons)} 节课程、{len(pending_slides)} 段单页未生成；"
                "已缓存的不会重复请求，稍后重跑本脚本即可继续。"
            )

    write_timings(timings)
    print(f"timings written: {TIMINGS_FILE.relative_to(ROOT)}", flush=True)


if __name__ == "__main__":
    main()
