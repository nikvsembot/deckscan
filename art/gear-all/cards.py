import cv2,json,glob,numpy as np
T='/tmp/claude-tool-results/98aa2e89-0ca1-5fcf-a046-09ddbf5d5fcc/'; D=json.load(open('/home/claude/gs/data/cards.json'))['cards']
U=[c['id'] for c in D if c['t']=='Unit']; LG=[c['id'] for c in D if c['t']=='Legend']; Nm={c['id']:c['n'] for c in D}
SH=[(k,U[i*10:i*10+10]) for i,k in enumerate(['gmowre','ltqk52','t3ybgh','aj566q','n5s7am','3xs3j3','1s8mno','i5ka46'])]+[(k,LG[i*10:i*10+10]) for i,k in enumerate(['lg6ttf','1j5ubg','02tf3t'])]
IDS=[i for _,l in SH for i in l]; C={}
for k,l in SH:
    im=cv2.imread(glob.glob(T+f'*{k}*')[0]); w=1464/5; h=822.0/2 if False else 409
    for j,i in enumerate(l): x=int(round((j%5)*w)); y=(j//5)*409; C[i]=im[y:y+409,x:x+293]
