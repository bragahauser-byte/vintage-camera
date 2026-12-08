# Builds film-data.json: characteristic curves (log H relative to the sheet's reference exposure),
# spectral sensitivity (log), MTF, from the vector paths of the Kodak sheets and the pixel trace of the Fujifilm sheet.
import json, math
def interp(pts, x):
    pts=sorted(pts)
    if x<=pts[0][0]: return pts[0][1]
    if x>=pts[-1][0]: return pts[-1][1]
    for (a,b),(c,d) in zip(pts,pts[1:]):
        if a<=x<=c: return b+(d-b)*(x-a)/(c-a) if c>a else b
def resample(pts, step, lo=None, hi=None, nd=3):
    pts=sorted(pts); lo=pts[0][0] if lo is None else lo; hi=pts[-1][0] if hi is None else hi
    n=int(round((hi-lo)/step)); return [[round(lo+i*step,3), round(interp(pts,lo+i*step),nd)] for i in range(n+1)]
out={}
# Portra 400 (E-4050)
P=json.load(open('s4050/paths.json'))
ch=lambda p:[(-4+(x-81.163)/36.887,(y-504.632)/46.129) for x,y in p]
se=lambda p:[(300+(x-96.248)/20.05*50,(y-297.47)/37.86) for x,y in p]
mt=lambda p:[(10**((x-348.429)/73.17),10**((y-280.769)/72.06)) for x,y in p]
ref=-1.44
def charset(paths, ref): 
    return {k:[[round(x-ref,3),round(y,3)] for x,y in resample(c,0.1)] for k,c in paths.items()}
out['portra400']={'source':'Kodak E-4050 (jan. 2025), vector paths of page 4','logHRef':ref,
 'curves':charset({'b':ch(P[35]['pts']),'g':ch(P[36]['pts']),'r':ch(P[37]['pts'])},ref),
 'sensitivity':{'b':resample(se(P[50]['pts']),5,nd=2),'g':resample(se(P[52]['pts']),5,nd=2),'r':resample(se(P[51]['pts']),5,nd=2)},
 'mtf':{'b':[[round(a,1),round(b,1)] for a,b in mt(P[109]['pts'])][::3],'g':[[round(a,1),round(b,1)] for a,b in mt(P[110]['pts'])][::3],'r':[[round(a,1),round(b,1)] for a,b in mt(P[111]['pts'])][::3]}}
# Portra 800 (E-4040)
A=json.load(open('s4040/s1.json')); B=json.load(open('s4040/s2.json'))
ch8=lambda p,x0=81.6,y0=533.1:[(-4+(x-x0)/36.93,(y-y0)/46.1) for x,y in p]
se8=lambda p:[(300+(x-370.2)/20.08*50,(y-326.7)/37.9) for x,y in p]
mt8=lambda p:[(10**((x-71.6)/72.95),10**((y-293.3)/66.45)) for x,y in p]
out['portra800']={'source':'Kodak E-4040 (jan. 2025), vector paths of pages 4-5','logHRef':-1.74,
 'curves':charset({'b':ch8(A[7]['pts']),'g':ch8(A[8]['pts']),'r':ch8(A[9]['pts'])},-1.74),
 'curvesPush1':charset({'b':ch8(A[17]['pts'],81.2,293.5),'g':ch8(A[18]['pts'],81.2,293.5),'r':ch8(A[19]['pts'],81.2,293.5)},-1.74),
 'curvesPush2':charset({'b':ch8(A[31]['pts'],357.6,536.5),'g':ch8(A[32]['pts'],357.6,536.5),'r':ch8(A[33]['pts'],357.6,536.5)},-1.74),
 'sensitivity':{k:resample(se8(A[i]['pts']),5,nd=2) for k,i in (('b',46),('g',47),('r',48))},
 'mtf':{k:[[round(a,1),round(b,1)] for a,b in mt8(B[i]['pts'])][::3] for k,i in (('b',76),('g',77),('r',78))}}
# Gold 200 (E-7022)
G=json.load(open('s7022/s2.json'))
chg=lambda p:[(-3+(x-170.2)/96.1,(534.2-y)/96.1) for x,y in p]
sens=[]
for i,p in enumerate(G):
    xs=[q[0] for q in p['pts']]; ys=[q[1] for q in p['pts']]
    if 156<=min(xs) and max(xs)<=574 and 662<=min(ys) and max(ys)<=978 and len(p['pts'])>3: sens.append((i,[(250+(x-156.0)/41.8*50,(977.9-y)/79.0) for x,y in p['pts']]))
seg=lambda a,b:[q for i,p in sens if a<=i<=b for q in p]
out['gold200']={'source':'Kodak E-7022 (jun. 2023), vector paths of page 4','logHRef':-1.14,
 'curves':charset({'b':chg(G[34]['pts']),'g':chg(G[35]['pts']),'r':chg(G[36]['pts'])},-1.14),
 'sensitivity':{'b':resample(seg(61,74),5,nd=2),'g':resample(seg(75,96),5,nd=2),'r':resample(seg(105,125),5,nd=2)},
 'mtf':None}
# Superia X-TRA 400 (AF3-0217E): pixel trace of the page rendered at 200 % (characteristic) and readings of the sensitivity / MTF graphs
sup_b=[(-3.61,.727),(-3.36,.732),(-3.1,.753),(-2.85,.785),(-2.6,.881),(-2.35,1.029),(-2.09,1.21),(-1.84,1.39),(-1.21,1.836),(-0.96,2.011),(-0.71,2.186),(-0.46,2.366),(-0.2,2.536),(0.05,2.716),(0.17,2.806)]
sup_g=[(-3.61,.456),(-3.36,.462),(-3.1,.488),(-2.85,.531),(-2.6,.637),(-2.35,.785),(-2.09,.944),(-1.84,1.114),(-1.21,1.533),(-0.96,1.698),(-0.71,1.873),(-0.46,2.048),(-0.2,2.218),(0.05,2.393),(0.17,2.483)]
sup_r=[(-3.61,.138),(-3.36,.149),(-3.1,.191),(-2.85,.255),(-2.6,.34),(-2.35,.446),(-2.09,.594),(-1.84,.743),(-1.21,1.13),(-0.96,1.284),(-0.71,1.443),(-0.46,1.592),(-0.2,1.751),(0.05,1.91),(0.17,1.995)]
out['superia400']={'source':'Fujifilm AF3-0217E (Superia X-TRA 400 [CH]), page 6 traced from the rendered page','logHRef':-1.67,
 'logHRefNote':'a folha não traz Log H Ref; derivado do item 12 da folha (cartão cinza 18%%: densidade vermelha 0,75 a 0,95): log H em que a curva vermelha vale 0,85 = -1,67 (vermelho ali: %.2f)'%interp(sup_r,-1.67),
 'curves':charset({'b':sup_b,'g':sup_g,'r':sup_r},-1.67),
 'sensitivity':{'b':resample([(400,.98),(410,1.34),(430,1.40),(450,1.41),(465,1.53),(472,1.59),(480,1.46),(490,.98),(500,.41),(508,0)],5,nd=2),
   'g':resample([(462,-.24),(480,.41),(500,.77),(520,.98),(540,1.34),(556,1.52),(565,1.46),(580,.98),(590,.41),(598,-.2)],5,nd=2),
   'r':resample([(570,0),(580,.65),(595,1.02),(610,1.2),(630,1.28),(645,1.28),(655,.98),(665,.41),(675,-.08)],5,nd=2)},
 'sensitivityNote':'escala relativa (o gráfico só dá uma barra de 1,0 em log); lido do gráfico',
 'mtf':{'y':[[3,113],[10,112],[20,97],[30,80],[50,56],[70,39],[100,23]]}}
json.dump(out, open('film-data.json','w'), indent=0)
for k,v in out.items(): print(k, {c:len(x) for c,x in v['curves'].items()}, v.get('logHRefNote',''))
