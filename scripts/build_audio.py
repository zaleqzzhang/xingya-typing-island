#!/usr/bin/env python3
"""Build the bundled narration files with a high-fidelity mastering pipeline.

Usage: python3 scripts/build_audio.py
Requires: macOS `say`, `ffmpeg`, and the "Flo (中文（中国大陆）)" voice.

Pipeline:
  1. Capture the neural Chinese voice as native lossless AIFF with natural pauses.
  2. Apply gentle high-pass, tonal balance, and soft-knee speech compression.
  3. Measure loudness, then normalize in linear mode to -16 LUFS / -1.5 dBTP.
  4. Add a quiet scene-specific chime before quiz / result / praise clips.
  5. Master fade-in / fade-out, then encode AAC-LC 192 kbps stereo at 48 kHz.
"""

from __future__ import annotations

import json
import math
import re
import shutil
import struct
import subprocess
import tempfile
import wave
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio"
VOICE = "Flo (中文（中国大陆）)"
RATE = "164"
SAMPLE_RATE = 48000
TARGET_I = "-16"
TARGET_TP = "-1.5"
TARGET_LRA = "7"

# [[slnc N]] is the macOS `say` command for a natural N-millisecond pause.
TRANSCRIPTS: dict[str, str] = {
    "welcome.m4a": "你好呀，小朋友！我是星星老师。[[slnc 260]]欢迎来到星芽打字岛！[[slnc 280]]在这里，每一次认真敲击，都会变成一颗闪亮的小星星。[[slnc 240]]准备好了吗？[[slnc 420]]我们一起出发吧！",
    "teacher-greeting.m4a": "嗨，小朋友！我是星星老师。[[slnc 250]]今天想聊点什么？[[slnc 380]]是坐姿、手指分工，还是怎样打得更快更准呢？[[slnc 300]]点一下话筒，慢慢说给我听吧。",
    "practice-intro.m4a": "准备好啦！[[slnc 160]]眼睛看屏幕，手指轻轻放回基准键。[[slnc 220]]不用着急，先打准，再打快。[[slnc 180]]加油！",
    "feedback-great.m4a": "太棒了！[[slnc 150]]你的手指越来越听话啦。",
    "feedback-try.m4a": "没关系，慢慢来。[[slnc 180]]先找准键，再轻轻敲下去。",
    "quiz-correct.m4a": "答对啦！",
    "quiz-wrong.m4a": "再想一想，[[slnc 150]]你可以的。",
    "result-three.m4a": "哇，三颗星！[[slnc 180]]又快又准，太了不起了！",
    "result-two.m4a": "真不错！[[slnc 150]]再练一次，离三颗星只差一点点。",
    "result-one.m4a": "完成就是进步！[[slnc 150]]保持准确，下次一定会更好。",
    "lesson-posture.m4a": "你好呀，小小探险家！[[slnc 220]]欢迎来到坐姿与手型课。[[slnc 240]]坐得稳，手指才会更听话。[[slnc 200]]记住三个一：眼睛离屏幕大约一臂远，胸口离桌沿大约一拳，双脚平放。[[slnc 260]]肩膀放松，手腕不要压在桌沿上。[[slnc 180]]手掌像握着一个看不见的小鸡蛋，手指自然弯曲。[[slnc 240]]现在，挺起小背，[[slnc 120]]跟我一起试一试吧！",
    "lesson-keyboard-map.m4a": "键盘其实是一张有规律的地图。[[slnc 260]]中间一排，是基准排；上面是上排和数字排；下面是下排。[[slnc 240]]先把左手四指放在 A S D F，右手四指放在 J K L 分号。[[slnc 220]]摸一摸 F 和 J，你会找到两条小凸起，它们就是键盘上的路标。[[slnc 280]]以 G 和 H 的中间为界，左手负责左半边，右手负责右半边。[[slnc 220]]记住，不用一口气背下所有键。[[slnc 160]]先找到自己的小家，再慢慢出发。",
    "lesson-home-base.m4a": "欢迎来到基准键大本营！[[slnc 240]]八个基准键，是八根手指温暖的小家。[[slnc 200]]左手四指住在 A S D F，右手四指住在 J K L 分号，两个大拇指轻轻放在空格键上方。[[slnc 260]]食指要负责旁边的 G 或 H，小指要负责回车和 Shift，所以每个小家都很重要。[[slnc 240]]刚开始，小指和无名指可能不太听话。[[slnc 160]]别着急，慢一点，让它们自己完成任务。[[slnc 220]]每天练两分钟，它们会越来越灵活。",
    "lesson-home-row-flow.m4a": "敲完一个键，手指要去哪里呢？[[slnc 380]]答案是：回家！[[slnc 240]]G 在 F 的右边，由左手食指伸过去敲；H 在 J 的左边，由右手食指伸过去敲。[[slnc 240]]敲完以后，马上缩回 F 和 J，这就是回位小魔术。[[slnc 220]]回位，能让每次出发的位置都一样，手指就不会迷路。[[slnc 260]]来，跟着节拍试一次：[[slnc 160]]敲，回；[[slnc 160]]敲，回。",
    "lesson-top-row.m4a": "云朵列车，要开进上排站啦！[[slnc 220]]上排字母是 Q W E R T Y U I O P。[[slnc 220]]左手负责 Q W E R T，右手负责 Y U I O P。[[slnc 240]]食指最灵活，所以左手食指负责 R 和 T，右手食指负责 Y 和 U。[[slnc 260]]敲上排键的时候，手掌不要整个抬起来，只让需要工作的那根手指向上伸。[[slnc 200]]敲完，像弹簧一样回到基准键。[[slnc 240]]记住：向上伸，敲一下，马上回家！",
    "lesson-bottom-row.m4a": "小潜艇要下潜啦！[[slnc 220]]下排字母是 Z X C V B N M。[[slnc 220]]左小指管 Z，左无名指管 X，左中指管 C，左食指管 V 和 B；右食指管 N 和 M。[[slnc 260]]下排离手掌最近，但向下伸的时候，手腕很容易跟着往下塌。[[slnc 220]]我们要让手背保持像小拱桥一样稳稳的，只动负责的那根手指。[[slnc 240]]敲到字母珍珠以后，马上回到基准键。",
    "lesson-numbers-symbols.m4a": "数字魔法塔到啦！[[slnc 220]]数字键 1 2 3 4 5 归左手，6 7 8 9 0 归右手。[[slnc 220]]4 和 5 由左手食指负责，6 和 7 由右手食指负责。[[slnc 260]]数字键上面还藏着符号，要请 Shift 来当魔法搭档。[[slnc 220]]记住口诀：两只手合作。[[slnc 260]]左手敲键，右手小指按 Shift；右手敲键，左手小指按 Shift。[[slnc 260]]比如打艾特符号，右手小指按住 Shift，左手无名指敲 2。[[slnc 180]]打完以后，马上松开 Shift 哦。",
    "lesson-words-sprint.m4a": "小火箭的燃料，是稳稳的节奏。[[slnc 220]]打单词的时候，眼睛看屏幕，提前看下一个字母。[[slnc 200]]每个字母敲清楚，单词之间，用大拇指轻轻按一下空格。[[slnc 220]]只用一个大拇指按空格就够了，按一下就松开，不要一直压着。[[slnc 260]]如果打错了，别慌，找到正确的键继续往下。[[slnc 220]]记住，先做到一个字母都不漏，再慢慢提速。[[slnc 240]]准确，是速度最好的朋友。",
    "lesson-pinyin-poet.m4a": "汉字是怎么敲出来的呢？[[slnc 380]]电脑键盘上虽然没有汉字，但我们可以先敲出拼音，再请输入法，把候选汉字列出来。[[slnc 260]]第一步，输入拼音字母；第二步，看候选框；第三步，按空格或者数字键选词。[[slnc 260]]大多数输入法里，按空格，会选择第一个候选词。[[slnc 220]]比如想打春天，就敲 chun tian，再按空格确认。[[slnc 240]]如果候选词不对，可以用数字键或方向键换一个。[[slnc 220]]平时多读多拼，你就能像小诗人一样，把汉字轻松敲出来。",
    "lesson-blind-typing.m4a": "欢迎来到盲打小城堡！[[slnc 220]]真正的盲打，不是闭上眼睛乱猜，而是眼睛看着屏幕，手指靠 F 和 J 的小凸起，还有敲完回位的习惯，来找到路。[[slnc 280]]提速有一个三步法：[[slnc 160]]慢，稳，快。[[slnc 220]]先用很慢的速度，把每个键敲对；连续几次保持同样的准确率；然后每次只比刚才快一点点。[[slnc 240]]如果错误变多，就回到稍慢的速度。[[slnc 260]]记住，准确第一，[[slnc 140]]速度自然会来。",
}

# Warm, bell-like pentatonic chimes for game moments. Frequencies are in Hz;
# each tuple is (frequency, start_seconds, duration_seconds, amplitude, stereo_pan).
CHIMES: dict[str, tuple[float, list[tuple[float, float, float, float, float]]]] = {
    "welcome.m4a": (
        0.78,
        [
            (523.25, 0.0, 0.40, 0.62, -0.28),
            (659.25, 0.11, 0.42, 0.68, 0.02),
            (783.99, 0.22, 0.58, 0.78, 0.30),
        ],
    ),
    "teacher-greeting.m4a": (
        0.68,
        [(783.99, 0.0, 0.42, 0.68, -0.22), (659.25, 0.13, 0.52, 0.72, 0.22)],
    ),
    "practice-intro.m4a": (
        0.58,
        [(523.25, 0.0, 0.38, 0.64, -0.22), (659.25, 0.11, 0.46, 0.72, 0.22)],
    ),
    "feedback-great.m4a": (
        0.72,
        [
            (523.25, 0.0, 0.34, 0.62, -0.26),
            (659.25, 0.10, 0.36, 0.66, 0.02),
            (783.99, 0.20, 0.50, 0.74, 0.28),
        ],
    ),
    "quiz-correct.m4a": (
        0.78,
        [
            (523.25, 0.0, 0.34, 0.62, -0.30),
            (659.25, 0.10, 0.36, 0.68, 0.0),
            (783.99, 0.20, 0.56, 0.78, 0.30),
        ],
    ),
    "quiz-wrong.m4a": (
        0.82,
        [(659.25, 0.0, 0.36, 0.54, -0.22), (523.25, 0.15, 0.50, 0.58, 0.22)],
    ),
    "result-three.m4a": (
        1.32,
        [
            (523.25, 0.0, 0.38, 0.74, -0.32),
            (659.25, 0.09, 0.38, 0.60, -0.12),
            (783.99, 0.18, 0.40, 0.74, 0.12),
            (880.0, 0.27, 0.42, 0.62, 0.24),
            (783.99, 0.37, 0.42, 0.58, 0.02),
            (1046.5, 0.48, 0.66, 0.80, 0.34),
        ],
    ),
    "result-two.m4a": (
        1.00,
        [
            (523.25, 0.0, 0.38, 0.62, -0.28),
            (659.25, 0.11, 0.40, 0.64, 0.0),
            (783.99, 0.22, 0.44, 0.68, 0.20),
            (1046.5, 0.34, 0.58, 0.74, 0.32),
        ],
    ),
    "result-one.m4a": (
        0.78,
        [(523.25, 0.0, 0.40, 0.58, -0.20), (659.25, 0.14, 0.54, 0.64, 0.22)],
    ),
}

SPEECH_PRE = ",".join(
    [
        "highpass=f=65",
        "equalizer=f=240:t=q:w=1.0:g=-1.0",
        "equalizer=f=3200:t=q:w=1.0:g=1.4",
        "acompressor=threshold=-18dB:ratio=2.2:attack=8:release=140:makeup=1.5",
    ]
)


def run(command: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, check=True, text=True, capture_output=True)


def synthesize_utterance(text: str, destination: Path, work_dir: Path, stem: str) -> None:
    """Render the neural voice to lossless AIFF, then convert to 48 kHz PCM WAV.

    AIFF is used for capture because it is the most stable `say` output format
    for long scripts containing multiple `[[slnc]]` pause commands. The voice
    is converted to 48 kHz before mastering and AAC encoding.
    """

    raw_aiff = work_dir / f"{stem}-raw.aiff"
    subprocess.run(["say", "-v", VOICE, "-r", RATE, "-o", str(raw_aiff), text], check=True)
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(raw_aiff),
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(destination),
        ]
    )


def write_chime(
    path: Path,
    duration: float,
    notes: list[tuple[float, float, float, float, float]],
) -> None:
    total = int(duration * SAMPLE_RATE)
    left = [0.0] * total
    right = [0.0] * total
    for frequency, start, length, amplitude, pan in notes:
        offset = int(start * SAMPLE_RATE)
        count = int(length * SAMPLE_RATE)
        angle = (max(-1.0, min(1.0, pan)) + 1.0) * math.pi / 4.0
        left_gain = math.cos(angle)
        right_gain = math.sin(angle)
        # Low notes lean toward warm wood/mallet; high notes bloom into glass bell.
        brightness = max(0.0, min(1.0, (frequency - 330.0) / 760.0))
        bell_scale = 0.58 + 0.42 * brightness
        mallet_scale = 1.06 - 0.28 * brightness
        sparkle_scale = 1.9 if amplitude >= 0.72 else 1.0
        for index in range(count):
            target = offset + index
            if target >= total:
                break
            time = index / SAMPLE_RATE
            attack = min(1.0, time / 0.008)
            envelope = attack * math.exp(-4.8 * time / length)
            phase = 2 * math.pi * frequency * time
            # Glass-bell partials with frequency-dependent decay.
            bell = (
                math.sin(phase)
                + 0.38 * math.exp(-1.5 * time / length) * math.sin(phase * 2.0)
                + 0.18 * math.exp(-2.2 * time / length) * math.sin(phase * 3.01)
                + 0.10 * math.exp(-3.2 * time / length) * math.sin(phase * 4.18)
            )
            # Short mallet transient, warm sub-octave pad, and airy shimmer.
            mallet = 0.22 * math.exp(-30 * time) * math.sin(phase * 5.2)
            warmth = 0.15 * math.exp(-2.4 * time / length) * math.sin(phase * 0.5)
            shimmer = 0.03 * math.exp(-11 * time) * math.sin(phase * 8.1)
            value = 0.20 * amplitude * envelope * (
                bell * bell_scale + mallet * mallet_scale + warmth + shimmer * sparkle_scale
            )
            left[target] += value * left_gain
            right[target] += value * right_gain

    # A tiny cross-fed stereo echo gives the bell a soft, toy-room tail.
    dry_left = left[:]
    dry_right = right[:]
    first_delay = int(0.105 * SAMPLE_RATE)
    second_delay = int(0.21 * SAMPLE_RATE)
    for index in range(first_delay, total):
        left[index] += dry_right[index - first_delay] * 0.105
        right[index] += dry_left[index - first_delay] * 0.105
    for index in range(second_delay, total):
        left[index] += dry_left[index - second_delay] * 0.042
        right[index] += dry_right[index - second_delay] * 0.042

    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(2)
        wav.setsampwidth(2)
        wav.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for sample_left, sample_right in zip(left, right):
            clipped_left = max(-0.98, min(0.98, sample_left))
            clipped_right = max(-0.98, min(0.98, sample_right))
            frames.extend(
                struct.pack(
                    "<hh",
                    int(clipped_left * 32767),
                    int(clipped_right * 32767),
                )
            )
        wav.writeframes(frames)


def measure_loudness(source: Path) -> dict[str, str]:
    result = run(
        [
            "ffmpeg",
            "-hide_banner",
            "-i",
            str(source),
            "-af",
            f"{SPEECH_PRE},loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:print_format=json",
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
        f"loudnorm=I={TARGET_I}:TP={TARGET_TP}:LRA={TARGET_LRA}:"
        f"measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:"
        f"offset={stats['target_offset']}:linear=true"
    )
    run(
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
            str(SAMPLE_RATE),
            "-ac",
            "1",
            "-c:a",
            "pcm_s16le",
            str(destination),
        ]
    )


def apply_scene_audio(
    mastered: Path,
    destination: Path,
    chime: Path | None,
    extra_gain_db: float = 0.0,
) -> None:
    source = mastered
    if chime is not None:
        # Join stereo chime frames with the mono voice duplicated to L/R.
        # This preserves stereo width and avoids filter-graph gain changes.
        source = destination.with_name(f"{destination.stem}-joined.wav")
        with wave.open(str(source), "wb") as joined:
            joined.setnchannels(2)
            joined.setsampwidth(2)
            joined.setframerate(SAMPLE_RATE)
            with wave.open(str(chime), "rb") as chime_wav:
                if (
                    chime_wav.getframerate() != SAMPLE_RATE
                    or chime_wav.getnchannels() != 2
                    or chime_wav.getsampwidth() != 2
                ):
                    raise RuntimeError(f"提示音格式不一致：{chime.name}")
                joined.writeframes(chime_wav.readframes(chime_wav.getnframes()))
            with wave.open(str(mastered), "rb") as voice_wav:
                if (
                    voice_wav.getframerate() != SAMPLE_RATE
                    or voice_wav.getnchannels() != 1
                    or voice_wav.getsampwidth() != 2
                ):
                    raise RuntimeError(f"人声格式不一致：{mastered.name}")
                voice_frames = voice_wav.readframes(voice_wav.getnframes())
            stereo_voice = bytearray(len(voice_frames) * 2)
            stereo_voice[0::4] = voice_frames[0::2]
            stereo_voice[1::4] = voice_frames[1::2]
            stereo_voice[2::4] = voice_frames[0::2]
            stereo_voice[3::4] = voice_frames[1::2]
            joined.writeframes(bytes(stereo_voice))

    filters: list[str] = []
    if extra_gain_db:
        filters.append(f"volume={extra_gain_db}dB")
    if chime is not None:
        filters.append("volume=0.7071")
    filters.append("afade=t=in:st=0:d=0.04,areverse,afade=t=in:st=0:d=0.12,areverse")

    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(source),
            "-af",
            ",".join(filters),
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "2" if chime is not None else "1",
            "-c:a",
            "pcm_s16le",
            str(destination),
        ]
    )


def encode_aac(source: Path, destination: Path) -> None:
    run(
        [
            "ffmpeg",
            "-y",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(source),
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "2",
            "-c:a",
            "aac",
            "-profile:a",
            "aac_low",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(destination),
        ]
    )


def main() -> None:
    if shutil.which("say") is None or shutil.which("ffmpeg") is None:
        raise SystemExit("需要 macOS 的 say 和 ffmpeg 才能重新生成配音。")
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # macOS `say` can abort when writing WAVE files into the sandbox's
    # /var/folders temporary directory, so use /tmp explicitly.
    with tempfile.TemporaryDirectory(prefix="xingya-audio-", dir="/tmp") as tmp:
        tmp_dir = Path(tmp)
        for filename, text in TRANSCRIPTS.items():
            stem = filename.replace(".m4a", "")
            raw_wav = tmp_dir / f"{stem}-raw.wav"
            mastered_wav = tmp_dir / f"{stem}-mastered.wav"
            final_wav = tmp_dir / f"{stem}-final.wav"
            output = OUT_DIR / filename

            synthesize_utterance(text, raw_wav, tmp_dir, stem)
            master_voice(raw_wav, mastered_wav)

            chime_path: Path | None = None
            if filename in CHIMES:
                duration, notes = CHIMES[filename]
                chime_path = tmp_dir / f"{stem}-chime.wav"
                write_chime(chime_path, duration, notes)

            apply_scene_audio(
                mastered_wav,
                final_wav,
                chime_path,
            )
            encode_aac(final_wav, output)
            print(f"{filename}: {output.stat().st_size / 1024:.1f} KB", flush=True)


if __name__ == "__main__":
    main()
