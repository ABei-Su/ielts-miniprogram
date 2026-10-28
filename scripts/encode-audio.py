"""Convert generated 16k mono WAV files to 32 kbps MP3 for the mini-program."""
import sys, wave
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent / 'tmp/audio-tools'))
import lameenc
target = root / 'miniprogram/assets/audio'
target.mkdir(parents=True, exist_ok=True)
count = 0
for source in (root / 'audio-source').glob('*.wav'):
    with wave.open(str(source), 'rb') as f:
        assert f.getnchannels() == 1 and f.getsampwidth() == 2
        enc = lameenc.Encoder()
        enc.set_bit_rate(32)
        enc.set_in_sample_rate(f.getframerate())
        enc.set_channels(1)
        enc.set_quality(2)
        data = enc.encode(f.readframes(f.getnframes())) + enc.flush()
    (target / (source.stem + '.mp3')).write_bytes(data)
    count += 1
assert count == 103, count
print(f'Encoded {count} MP3 files, {sum(p.stat().st_size for p in target.glob("*.mp3"))} bytes')
