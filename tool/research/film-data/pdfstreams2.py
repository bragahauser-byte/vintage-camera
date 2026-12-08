import re, sys, zlib, os
data = open(sys.argv[1], 'rb').read(); out = sys.argv[2]; os.makedirs(out, exist_ok=True)
i = 0; k = 0
for m in re.finditer(rb'stream\r?\n', data):
    if data[m.start()-3:m.start()] == b'end': continue
    s = m.end(); e = data.find(b'endstream', s)
    try: dec = zlib.decompressobj().decompress(data[s:e])
    except Exception: continue
    ops = len(re.findall(rb'[\d.\-]+ [\d.\-]+ [lm]\b', dec))
    if ops > 50:
        k += 1; open(f'{out}/s{k}.txt','wb').write(dec); print(k, len(dec), ops)
