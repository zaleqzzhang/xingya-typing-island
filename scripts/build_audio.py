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
}

# 每节课的 4 段逐页讲解稿：与知识卡上的动画逐步骤对应。
# 文件名规则：slide-<lessonId>-<1..4>.m4a
LESSON_SLIDE_KEYS: dict[str, list[str]] = {
    "lesson-posture.m4a": ["slide-posture-1", "slide-posture-2", "slide-posture-3", "slide-posture-4"],
    "lesson-keyboard-map.m4a": [
        "slide-keyboard-map-1",
        "slide-keyboard-map-2",
        "slide-keyboard-map-3",
        "slide-keyboard-map-4",
    ],
    "lesson-home-base.m4a": ["slide-home-base-1", "slide-home-base-2", "slide-home-base-3", "slide-home-base-4"],
    "lesson-home-row-flow.m4a": ["slide-home-flow-1", "slide-home-flow-2", "slide-home-flow-3", "slide-home-flow-4"],
    "lesson-top-row.m4a": ["slide-top-row-1", "slide-top-row-2", "slide-top-row-3", "slide-top-row-4"],
    "lesson-bottom-row.m4a": ["slide-bottom-row-1", "slide-bottom-row-2", "slide-bottom-row-3", "slide-bottom-row-4"],
    "lesson-numbers-symbols.m4a": [
        "slide-numbers-symbols-1",
        "slide-numbers-symbols-2",
        "slide-numbers-symbols-3",
        "slide-numbers-symbols-4",
    ],
    "lesson-words-sprint.m4a": [
        "slide-words-sprint-1",
        "slide-words-sprint-2",
        "slide-words-sprint-3",
        "slide-words-sprint-4",
    ],
    "lesson-pinyin-poet.m4a": ["slide-pinyin-poet-1", "slide-pinyin-poet-2", "slide-pinyin-poet-3", "slide-pinyin-poet-4"],
    "lesson-blind-typing.m4a": [
        "slide-blind-typing-1",
        "slide-blind-typing-2",
        "slide-blind-typing-3",
        "slide-blind-typing-4",
    ],
}

SLIDE_TRANSCRIPTS: dict[str, str] = {
    # 坐姿与手型
    "slide-posture-1": "欢迎来到坐姿与手型课！[[slnc 220]]先看这位小朋友：背挺直，肩膀放松，双脚稳稳放好。[[slnc 200]]坐得像小松树一样直，手指才会更听话。",
    "slide-posture-2": "坐姿有三个一。[[slnc 200]]眼睛离屏幕大约一臂远；[[slnc 180]]胸口离桌沿大约一拳；[[slnc 180]]双脚平放在地面，这就是一平。[[slnc 220]]跟着动画里的亮点，一项一项检查吧。",
    "slide-posture-3": "小手要变成一座轻轻的小拱桥。[[slnc 200]]掌心像握着一个看不见的小鸡蛋，手指自然弯曲，[[slnc 160]]指尖轻轻落在 A S D F、J K L 分号上。",
    "slide-posture-4": "看看这两个坐姿：[[slnc 180]]左边坐得直直的是小松树，右边趴在桌子上的是小懒虫。[[slnc 240]]坐直了，眼睛看得清，肩膀也不酸。[[slnc 180]]我们都要做小松树哦。",
    # 认识键盘
    "slide-keyboard-map-1": "键盘其实是一张有规律的地图。[[slnc 200]]上面是数字排，往下是上排，中间是基准排，最下面是下排。[[slnc 220]]记住这四条小路，找键就容易多啦。",
    "slide-keyboard-map-2": "现在把左右食指放到 F 和 J 上，[[slnc 160]]摸一摸，你会摸到两条小凸起。[[slnc 200]]它们就像键盘上的小路灯，闭上眼睛也能找到基准键。",
    "slide-keyboard-map-3": "以 G 和 H 的中间为界，左手负责左半边，右手负责右半边。[[slnc 200]]两个大拇指一起管空格键。[[slnc 180]]哪边归哪只手，看动画就明白啦。",
    "slide-keyboard-map-4": "认识键盘，不用死记硬背。[[slnc 200]]先把左手四指放在 A S D F，右手四指放在 J K L 分号，[[slnc 160]]再用手指去感受每个键的距离。",
    # 基准键：八个小家
    "slide-home-base-1": "欢迎来到基准键大本营！[[slnc 200]]A S D F 是左手四根手指的小家，J K L 分号是右手四根手指的小家。[[slnc 220]]八根手指，八个温暖的小家。",
    "slide-home-base-2": "一根手指，一个家。[[slnc 200]]左手从左到右：小指 A，无名指 S，中指 D，食指 F。[[slnc 200]]右手从左到右：食指 J，中指 K，无名指 L，小指分号。",
    "slide-home-base-3": "把八根手指轻轻搭在基准键上，手掌中间留出一个小拱门。[[slnc 200]]指尖像小锤子一样轻轻弹一下，[[slnc 160]]敲完马上回到自己的家。",
    "slide-home-base-4": "小指和无名指最会偷懒。[[slnc 180]]看，A、S、L 和分号亮起来了，[[slnc 180]]这些键要请它们自己来敲，别总是让食指帮忙哦。",
    # 回位小魔术
    "slide-home-flow-1": "G 和 H 住在 F 和 J 的中间。[[slnc 200]]看，左手食指从 F 向右伸，敲一下 G，再回到 F；[[slnc 200]]右手食指从 J 向左伸，敲一下 H，再回到 J。",
    "slide-home-flow-2": "敲完键，手指要去哪里呢？[[slnc 260]]答案是回家！[[slnc 200]]基准键像一块小磁铁，敲完别的键，手指就被吸回 F 和 J，[[slnc 180]]下一次出发就不会迷路。",
    "slide-home-flow-3": "跟着节拍，慢动作练一次。[[slnc 200]]第一步，从基准键出发；[[slnc 180]]第二步，轻轻敲一下目标键；[[slnc 180]]第三步，马上回到 F 和 J。[[slnc 200]]敲，回；敲，回。",
    "slide-home-flow-4": "敲完 G，如果手指停在 G 上，下一次敲 F 就会慢半拍。[[slnc 240]]看，动画里提醒我们：别停在别人的家。[[slnc 200]]敲完马上回位，才是真本事。",
    # 上排探险
    "slide-top-row-1": "云朵列车开进上排站啦！[[slnc 200]]上排字母从左到右是 Q W E R T Y U I O P。[[slnc 220]]左手负责 Q W E R T，右手负责 Y U I O P。",
    "slide-top-row-2": "每一根手指只管自己那一列。[[slnc 180]]Q 对 A，W 对 S，E 对 D；[[slnc 200]]食指最灵活，左手食指管 R 和 T，右手食指管 Y 和 U。",
    "slide-top-row-3": "敲上排键，手掌不要整个抬起来。[[slnc 200]]看，左手食指从 F 向上伸到 R，敲一下回到 F；[[slnc 200]]右手食指从 J 向上伸到 U，敲一下回到 J。",
    "slide-top-row-4": "上排离基准键最远，敲完更要记得回家。[[slnc 200]]像弹簧一样，敲一下，马上缩回 F 和 J。[[slnc 200]]向上伸，敲一下，马上回位，你学会了吗？",
    # 下排奇遇
    "slide-bottom-row-1": "小潜艇下潜啦！[[slnc 200]]下排字母是 Z X C V B N M，旁边还有逗号、句号和斜杠。[[slnc 220]]左手管左边，右手管右边，一起向下探一探。",
    "slide-bottom-row-2": "下排也有自己的分工：[[slnc 180]]左小指管 Z，左无名指管 X，左中指管 C，左食指管 V 和 B，[[slnc 180]]右食指管 N 和 M。",
    "slide-bottom-row-3": "向下伸的时候，手腕要保持稳定，别跟着往下塌。[[slnc 220]]看，左手食指从 F 向下敲 V，再回 F；[[slnc 180]]右手食指从 J 向下敲 N，再回 J。",
    "slide-bottom-row-4": "敲到下排的字母珍珠以后，千万别停在那里。[[slnc 200]]马上回到 F 和 J 的家，手背像小拱桥一样稳稳的，[[slnc 180]]下一次出发才会又快又准。",
    # 数字与符号
    "slide-numbers-symbols-1": "数字魔法塔到啦！[[slnc 200]]数字键 1 2 3 4 5 归左手，6 7 8 9 0 归右手。[[slnc 220]]左边亮起来的时候是左手，右边亮起来的时候是右手。",
    "slide-numbers-symbols-2": "数字键的手指分工是：[[slnc 180]]1 左小指，2 左无名指，3 左中指，4 和 5 左食指；[[slnc 180]]6 和 7 右食指，8 右中指，9 右无名指，0 右小指。",
    "slide-numbers-symbols-3": "数字键上面还藏着符号，要请 Shift 来当魔法搭档。[[slnc 200]]看：右小指按住 Shift，左小指敲 1，变成感叹号；[[slnc 180]]右小指按住 Shift，左无名指敲 2，变成艾特符号；[[slnc 180]]右手敲斜杠的时候，就请左小指按住 Shift，变成问号。",
    "slide-numbers-symbols-4": "记住，Shift 不能一只手全包。[[slnc 180]]左手敲键，右手小指按 Shift；右手敲键，左手小指按 Shift。[[slnc 200]]两只手合作，手指才不会打结。[[slnc 180]]打完符号，记得马上松开 Shift 哦。",
    # 单词小火箭
    "slide-words-sprint-1": "小火箭的燃料，是稳稳的节奏。[[slnc 200]]看，cat、dog、sun 三个单词跟着拍子，一下一下均匀地向前走。[[slnc 180]]不忽快，也不忽慢。",
    "slide-words-sprint-2": "打完一个单词，用大拇指轻轻按一下空格。[[slnc 200]]看，敲完 cat，大拇指轻点空格，再接着敲 dog。[[slnc 180]]按一下就松开，不要一直压着。",
    "slide-words-sprint-3": "敲键盘的时候，眼睛要比手指快半步。[[slnc 200]]手指正在敲当前这个字母，眼睛已经看向下一个字母了。[[slnc 180]]这样手指就不用停下来找方向。",
    "slide-words-sprint-4": "这些小习惯会让小火箭漏油：[[slnc 180]]用食指按空格，连续猛敲空格，为了快而低头找键。[[slnc 220]]避开它们，用大拇指轻点一次空格，准确率才会稳稳的。",
    # 拼音小诗人
    "slide-pinyin-poet-1": "汉字是怎么敲出来的呢？[[slnc 240]]看，先敲出拼音 chun，输入法会列出候选字，[[slnc 200]]再按一下空格，春字就跳到屏幕上啦。",
    "slide-pinyin-poet-2": "记住拼音输入三步口诀：[[slnc 180]]第一步，想好拼音；[[slnc 160]]第二步，用正确指法敲字母；[[slnc 160]]第三步，看候选框，按空格或数字键选词。",
    "slide-pinyin-poet-3": "打拼音的时候，手指从基准键出发，眼睛要留在候选框上。[[slnc 220]]看，候选词亮起来了，找到想要的词，再按空格或数字键确认。",
    "slide-pinyin-poet-4": "遇到小问题别着急。[[slnc 180]]候选词不对，就按对应的数字键换一个；[[slnc 180]]拼音打错了，就按退格键删掉，再重新敲。[[slnc 200]]多读多拼，你也能像小诗人一样。",
    # 盲打小城堡
    "slide-blind-typing-1": "欢迎来到盲打小城堡！[[slnc 200]]真正的盲打，不是闭上眼睛乱猜。[[slnc 200]]看，眼睛看着屏幕，键盘上的字母慢慢藏起来，[[slnc 180]]手指靠 F 和 J 的小凸起找到路。",
    "slide-blind-typing-2": "盲打有三个好帮手：[[slnc 180]]第一，摸一摸 F 和 J 的小凸起；[[slnc 160]]第二，敲完就回位；[[slnc 160]]第三，固定手指分工。[[slnc 200]]有它们帮忙，不看键盘也能敲对。",
    "slide-blind-typing-3": "提速有一个三步法：[[slnc 160]]慢、稳、快。[[slnc 200]]先用很慢的速度，把每个键都敲对；[[slnc 180]]再连续几次保持准确；[[slnc 180]]最后每次只比刚才快一点点。",
    "slide-blind-typing-4": "别让假盲打骗了自己。[[slnc 180]]闭着眼睛乱猜可不行；[[slnc 180]]不确定的时候，轻轻摸一摸 F 和 J，确认手指在家。[[slnc 200]]不省略回位，准确第一，速度自然会来。",
}

# 整课讲解由 4 段逐页讲解按顺序拼成，保证音频与知识卡动画一一对应。
for _lesson_file, _slide_keys in LESSON_SLIDE_KEYS.items():
    TRANSCRIPTS[_lesson_file] = "[[slnc 420]]".join(SLIDE_TRANSCRIPTS[_key] for _key in _slide_keys)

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
