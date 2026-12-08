# polylines (absolute PDF coords) from a content stream: handles q/Q, "a b c d e f cm" (translation+scale), m/l/c/S
import re, sys, json
txt = open(sys.argv[1], 'r', encoding='latin-1').read()
tok = re.findall(r'\[[^\]]*\]|/[^\s/\[\]()<>]+|\([^)]*\)|[^\s]+', txt)
stack=[]; M=[1,0,0,1,0,0]; nums=[]; cur=[]; paths=[]; lw=1
def ap(x,y): a,b,c,d,e,f=M; return (round(a*x+c*y+e,3), round(b*x+d*y+f,3))
def mul(n,m): a,b,c,d,e,f=n; A,B,C,D,E,F=m; return [a*A+b*C, a*B+b*D, c*A+d*C, c*B+d*D, e*A+f*C+E, e*B+f*D+F]
for t in tok:
    try: nums.append(float(t)); continue
    except: pass
    if t=='q': stack.append((M[:],lw))
    elif t=='Q': M,lw=stack.pop() if stack else (M,lw)
    elif t=='cm' and len(nums)>=6: M=mul(nums[-6:],M)
    elif t=='w' and nums: lw=nums[-1]
    elif t=='m' and len(nums)>=2:
        if len(cur)>1: paths.append((lw,cur))
        cur=[ap(*nums[-2:])]
    elif t=='l' and len(nums)>=2: cur.append(ap(*nums[-2:]))
    elif t=='c' and len(nums)>=6: cur.append(ap(*nums[-2:]))
    elif t in ('v','y') and len(nums)>=4: cur.append(ap(*nums[-2:]))
    elif t in ('S','s','f','F','B','b','n','f*','B*','h','W','W*'):
        if t not in ('h','W','W*') and len(cur)>1: paths.append((lw,cur)); cur=[]
        elif t not in ('h','W','W*'): cur=[]
    nums=[]
json.dump([{'lw':lw,'pts':p} for lw,p in paths], open(sys.argv[2],'w'))
print(len(paths))
