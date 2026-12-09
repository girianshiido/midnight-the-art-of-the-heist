"""Render the two MIDNIGHT loops with FluidSynth and the supplied General MIDI bank."""

import argparse
from pathlib import Path
import struct
import subprocess
from tempfile import TemporaryDirectory

PPQ = 480
ROOT = Path(__file__).resolve().parents[1]

# D minor, with a chromatic turnaround. Each voicing avoids the bass register.
HARMONY = [
    (38, (53, 57, 60, 64)), (34, (53, 57, 60, 62)),
    (31, (53, 57, 58, 62)), (33, (55, 58, 61, 64)),
    (38, (53, 57, 60, 64)), (36, (52, 55, 59, 62)),
    (35, (53, 57, 62, 65)), (33, (55, 58, 61, 64)),
    (34, (53, 57, 60, 62)), (36, (55, 58, 62, 65)),
    (29, (52, 55, 57, 60)), (33, (55, 58, 61, 64)),
    (38, (53, 57, 60, 64)), (31, (53, 57, 58, 62)),
    (34, (53, 57, 60, 62)), (33, (55, 58, 61, 64)),
]
MELODY = {
    0: [(0.5, 69, 1.25), (2, 72, .6), (3, 74, .75)],
    1: [(0, 76, 1.6), (2.5, 74, .65)],
    2: [(1, 69, .75), (2, 67, 1.65)],
    3: [(1.5, 70, .7), (2.5, 73, .9)],
    4: [(0, 74, 1.7), (2, 69, .75), (3, 65, .6)],
    5: [(.75, 67, .7), (1.75, 71, 1.5)],
    6: [(0, 69, 1.8), (2.5, 65, .8)],
    7: [(.5, 64, 1.2), (2, 61, 1.6)],
    9: [(1.5, 70, .7), (2.5, 72, 1.3)],
    10: [(0, 69, 2.4), (3, 67, .7)],
    11: [(2, 65, .75), (3, 64, .65)],
    12: [(.5, 69, 1.25), (2, 72, .6), (3, 74, .75)],
    13: [(0, 77, 1.7), (2.5, 74, 1)],
    14: [(1, 72, .75), (2, 69, 1.6)],
    15: [(0, 70, 1.25), (1.5, 69, 1.5), (3.25, 73, .5)],
}


def variable_length(value):
    encoded = [value & 127]
    while value > 127:
        value >>= 7
        encoded.append((value & 127) | 128)
    return bytes(reversed(encoded))


def write_score(path, title):
    tempo = round(60_000_000 / (72 if title else 92))
    events = [(0, 0, b"\xff\x51\x03" + tempo.to_bytes(3, "big"))]
    parts = [(0, 0, 91, 56), (1, 32, 96, 63), (2, 11, 72, 77)]
    parts.append((3, 66 if title else 25, 76, 70))
    if not title:
        parts.append((9, 0, 54, 65))
    for channel, program, volume, pan in parts:
        events.extend((0, 1, bytes([code | channel, *values])) for code, values in [
            (0xC0, (program,)), (0xB0, (7, volume)), (0xB0, (10, pan)), (0xB0, (91, 36)),
        ])

    def note(channel, pitch, beat, duration, velocity):
        events.append((round(beat * PPQ), 2, bytes([0x90 | channel, pitch, velocity])))
        events.append((round((beat + duration) * PPQ), 0, bytes([0x80 | channel, pitch, 0])))

    for cycle in range(2):
        for bar, (root, chord) in enumerate(HARMONY):
            beat = (cycle * len(HARMONY) + bar) * 4
            for index, pitch in enumerate(chord):
                offset = index * .035 + (.15 if title else .6)
                note(0, pitch, beat + offset, 2.4 if title else .72, 53 + index * 3)
                if not title:
                    note(0, pitch, beat + 2.63 + index * .02, .75, 44 + index * 2)
            for offset, pitch, length, velocity in (
                (0, root, 1.25 if title else .48, 69),
                (2, root + 7, .85 if title else .36, 57),
                (3.5, HARMONY[(bar + 1) % len(HARMONY)][0] - 1, .32, 48),
            ):
                note(1, pitch, beat + offset, length, velocity)
            if not title:
                note(1, root + 12, beat + 1.5, .31, 51)
                for offset, pitch, velocity in ((0, 36, 50), (1, 37, 46), (2.5, 42, 34), (3, 37, 49), (3.67, 42, 31)):
                    note(9, pitch, beat + offset, .09, velocity)
            for index, (offset, pitch, length) in enumerate(MELODY.get(bar, ())):
                if title or bar % 4 != 2:
                    note(3, pitch - (0 if title else 12), beat + offset, length * .92, 63 + (index % 2) * 6)
                if index == 0:
                    note(2, pitch + 12, beat + offset + .03, min(length * .72, .85), 47)
            if bar in (3, 7, 11, 15):
                note(2, 76, beat + 2.75, .75, 48)

    track = bytearray()
    previous = 0
    for tick, _, message in sorted(events):
        track.extend(variable_length(tick - previous) + message)
        previous = tick
    beats = len(HARMONY) * 4
    track.extend(variable_length(2 * beats * PPQ - previous) + b"\xff\x2f\x00")
    path.write_bytes(b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ) + b"MTrk" + struct.pack(">I", len(track)) + track)
    return beats * tempo / 1_000_000


def render(soundfont):
    out = ROOT / "public" / "audio"
    out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temporary:
        directory = Path(temporary)
        for name in ("after-hours", "under-glass"):
            midi = directory / f"{name}.mid"
            wav = directory / f"{name}.wav"
            duration = write_score(midi, title=name == "after-hours")
            subprocess.run(
                ["fluidsynth", "-ni", "-q", "-r", "44100", "-g", ".8", "-F", str(wav), str(soundfont), str(midi)],
                check=True,
            )
            # Use the second cycle so the opening already contains the preceding release tails.
            audio = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", str(duration),
                     "-i", str(wav), "-t", str(duration), "-af", "loudnorm=I=-19:TP=-2:LRA=9", "-ar", "44100"]
            subprocess.run(audio + ["-c:a", "libvorbis", "-q:a", "4", str(out / f"{name}.ogg")], check=True)
            subprocess.run(audio + ["-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart", str(out / f"{name}.m4a")], check=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("soundfont", type=Path)
    render(parser.parse_args().soundfont.resolve())
