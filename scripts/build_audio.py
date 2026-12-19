#!/usr/bin/env python3
"""Build the bundled narration files with the macOS neural Chinese voice.

Usage: python3 scripts/build_audio.py
Requires: macOS `say`, `ffmpeg`, and the "Flo (中文（中国大陆）)" voice.
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "audio"
VOICE = "Flo (中文（中国大陆）)"
RATE = "168"

TRANSCRIPTS: dict[str, str] = {
    "welcome.m4a": "你好呀，我是星星老师。欢迎来到星芽打字岛！在这里，每一次认真敲击，都会变成一颗闪亮的小星星。准备好了吗？我们一起出发吧！",
    "teacher-greeting.m4a": "嗨，小朋友！我是星星老师。今天想聊点什么？是坐姿、手指分工，还是怎样打得更快更准呢？点一下话筒，说给我听吧。",
    "practice-intro.m4a": "准备好啦！眼睛看屏幕，手指轻轻放回基准键。不用着急，先打准，再打快。加油！",
    "feedback-great.m4a": "太棒了！你的手指越来越听话啦。",
    "feedback-try.m4a": "没关系，慢慢来。先找准键，再轻轻敲下去。",
    "quiz-correct.m4a": "答对啦！",
    "quiz-wrong.m4a": "再想一想，你可以的。",
    "result-three.m4a": "哇，三颗星！又快又准，太了不起了！",
    "result-two.m4a": "真不错！再练一次，离三颗星只差一点点。",
    "result-one.m4a": "完成就是进步！保持准确，下次一定会更好。",
    "lesson-posture.m4a": "你好呀，小小探险家！欢迎来到坐姿与手型课。坐得稳，手指才会更听话。记住三个一：眼睛离屏幕大约一臂远，胸口离桌沿大约一拳，双脚平放。肩膀放松，手腕不要压在桌沿上。手掌像握着一个看不见的小鸡蛋，手指自然弯曲。现在，挺起小背，跟我一起试一试吧！",
    "lesson-keyboard-map.m4a": "键盘其实是一张有规律的地图。中间一排是基准排，上面是上排和数字排，下面是下排。先把左手四指放在 A S D F，右手四指放在 J K L 分号。摸一摸 F 和 J，你会找到两条小凸起，它们就是键盘上的路标。以 G 和 H 的中间为界，左手负责左半边，右手负责右半边。记住，不用一口气背下所有键，先找到自己的小家，再慢慢出发。",
    "lesson-home-base.m4a": "欢迎来到基准键大本营！八个基准键，是八根手指温暖的小家。左手四指住在 A S D F，右手四指住在 J K L 分号，两个大拇指轻轻放在空格键上方。食指要负责旁边的 G 或 H，小指要负责回车和 Shift，所以每个小家都很重要。刚开始，小指和无名指可能不太听话，别着急，慢一点，让它们自己完成任务。每天练两分钟，它们会越来越灵活。",
    "lesson-home-row-flow.m4a": "敲完一个键，手指要去哪里呢？答案是：回家！G 在 F 的右边，由左手食指伸过去敲；H 在 J 的左边，由右手食指伸过去敲。敲完以后，马上缩回 F 和 J，这就是回位小魔术。回位能让每次出发的位置都一样，手指就不会迷路。来，跟着节拍试一次：敲，回；敲，回。",
    "lesson-top-row.m4a": "云朵列车要开进上排站啦！上排字母是 Q W E R T Y U I O P。左手负责 Q W E R T，右手负责 Y U I O P。食指最灵活，所以左手食指负责 R 和 T，右手食指负责 Y 和 U。敲上排键的时候，手掌不要整个抬起来，只让需要工作的那根手指向上伸，敲完像弹簧一样回到基准键。记住，向上伸，敲一下，马上回家！",
    "lesson-bottom-row.m4a": "小潜艇要下潜啦！下排字母是 Z X C V B N M。左小指管 Z，左无名指管 X，左中指管 C，左食指管 V 和 B；右食指管 N 和 M。下排离手掌最近，但向下伸的时候，手腕很容易跟着往下塌。我们要让手背保持像小拱桥一样稳稳的，只动负责的那根手指。敲到字母珍珠以后，马上回到基准键。",
    "lesson-numbers-symbols.m4a": "数字魔法塔到啦！数字键 1 2 3 4 5 归左手，6 7 8 9 0 归右手。4 和 5 由左手食指负责，6 和 7 由右手食指负责。数字键上面还藏着符号，要请 Shift 来当魔法搭档。记住口诀：两只手合作。左手敲键，右手小指按 Shift；右手敲键，左手小指按 Shift。比如打艾特符号，右手小指按住 Shift，左手无名指敲 2。打完以后马上松开 Shift 哦。",
    "lesson-words-sprint.m4a": "小火箭的燃料，是稳稳的节奏。打单词的时候，眼睛看屏幕，提前看下一个字母；每个字母敲清楚，单词之间用大拇指轻轻按一下空格。只用一个大拇指按空格就够了，按一下就松开，不要一直压着。如果打错了，别慌，找到正确的键继续往下。记住，先做到一个字母都不漏，再慢慢提速。准确，是速度最好的朋友。",
    "lesson-pinyin-poet.m4a": "汉字是怎么敲出来的呢？电脑键盘上虽然没有汉字，但我们可以先敲出拼音，再请输入法把候选汉字列出来。第一步，输入拼音字母；第二步，看候选框；第三步，按空格或者数字键选词。大多数输入法里，按空格会选择第一个候选词。比如想打春天，就敲 chun tian，再按空格确认。如果候选词不对，可以用数字键或方向键换一个。平时多读多拼，你就能像小诗人一样，把汉字轻松敲出来。",
    "lesson-blind-typing.m4a": "欢迎来到盲打小城堡！真正的盲打，不是闭上眼睛乱猜，而是眼睛看着屏幕，手指靠 F 和 J 的小凸起，还有敲完回位的习惯来找到路。提速有一个三步法：慢，稳，快。先用很慢的速度把每个键敲对；连续几次保持同样的准确率；然后每次只比刚才快一点点。如果错误变多，就回到稍慢的速度。记住，准确第一，速度自然会来。",
}


def main() -> None:
    if shutil.which("say") is None or shutil.which("ffmpeg") is None:
        raise SystemExit("需要 macOS 的 say 和 ffmpeg 才能重新生成配音。")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="xingya-audio-") as tmp:
        tmp_dir = Path(tmp)
        for filename, text in TRANSCRIPTS.items():
            aiff = tmp_dir / filename.replace(".m4a", ".aiff")
            subprocess.run(["say", "-v", VOICE, "-r", RATE, "-o", str(aiff), text], check=True)
            output = OUT_DIR / filename
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-i",
                    str(aiff),
                    "-af",
                    "loudnorm=I=-16:TP=-1.5:LRA=7,afade=t=in:st=0:d=0.04,areverse,afade=t=in:st=0:d=0.08,areverse",
                    "-ar",
                    "44100",
                    "-ac",
                    "1",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "96k",
                    "-movflags",
                    "+faststart",
                    str(output),
                ],
                check=True,
            )
            print(f"{filename}: {output.stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main()
