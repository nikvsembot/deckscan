from real import *
import math
BG=np.array([10,11,11],np.float32)/255
f=lambda a:a.astype(np.float32)/255
OX,OY=250,250
def canvas(): return np.ones((H,W,3),np.float32)*BG
def put(c,im,a,x,y,op=1.):
    h,w=im.shape[:2]; x0,y0=max(0,x),max(0,y); x1,y1=min(W,x+w),min(H,y+h); s=(slice(y0-y,y1-y),slice(x0-x,x1-x)); d=(slice(y0,y1),slice(x0,x1)); A=(a[s]*op)[...,None]; c[d]=c[d]*(1-A)+im[s]*A
def add(c,l): c[:]=1-(1-np.clip(c,0,1))*(1-np.clip(l,0,1))
def rounded(r=20): m=np.zeros((700,500),np.float32); cv2.rectangle(m,(r,0),(499-r,699),1,-1); cv2.rectangle(m,(0,r),(499,699-r),1,-1); [cv2.circle(m,p,r,1,-1,cv2.LINE_AA) for p in((r,r),(499-r,r),(r,699-r),(499-r,699-r))]; return m
RM=rounded()
def glow_card(c,col,s=38,k=.9): m=np.zeros((H,W),np.float32); m[OY:OY+700,OX:OX+500]=RM; g=cv2.GaussianBlur(m,(0,0),s); add(c,g[...,None]*np.array(col,np.float32)*k)
def shadow(c): m=np.zeros((H,W),np.float32); m[OY+14:OY+714,OX+4:OX+504]=RM; c*=1-.6*cv2.GaussianBlur(m,(0,0),16)[...,None]
def mantis(card,atk=0):
    c=canvas(); m=cv2.imread('mantis-b.png',-1); m=m.copy(); fade=np.clip((OY+690-np.arange(H))/30,0,1); m[...,3]=(m[...,3]*fade[:,None]).astype(np.uint8)
    put(c,f(m[...,:3]),f(m[...,3]),0,0); shadow(c); put(c,f(m[...,:3]),f(m[...,3]),0,0); put(c,f(card),RM,OX,OY); return c
def sandy(card,mk,atk=0):
    c=canvas(); glow_card(c,(.95,.72,.16),30,.55); glow_card(c,(1,.95,.75),6,.25); shadow(c); 
    im=f(card).copy(); M=f(mk); bgd=1-M; art=np.zeros_like(M); art[40:570,30:470]=1; dim=(1-.42*bgd*cv2.GaussianBlur(art,(0,0),8)*(art))[...,None]; tint=im.mean(2,keepdims=True)*np.array([1.05,.82,.45],np.float32); w=(.55*bgd*art)[...,None]; im=(im*(1-w)+tint*w)*dim; put(c,im,RM,OX,OY)
    src=f(card); lum=src.mean(2,keepdims=True); n=9; step=17+10*atk
    for k in range(n,0,-1):   # copies of the character only
        t=k/n; col=np.array([1.0,.86,.30],np.float32)*(1-t)+np.array([.85,.18,.35],np.float32)*t; g=np.clip(lum**.8*1.25,0,1)*col+src*.18*(1-t); lines=(.80+.20*((np.arange(700)//3)%2))[:,None,None]; g=g*lines
        ed=cv2.morphologyEx(M,cv2.MORPH_GRADIENT,np.ones((5,5))); g=np.clip(g+ed[...,None]*col*.8,0,1); put(c,g,M,OX-int(step*k*(1+.05*k)),OY-int(1.5*k),(.80*(1-t)+.10))
    rim=np.clip(cv2.GaussianBlur(M,(0,0),7)-M,0,1)*2; L=np.zeros((H,W,3),np.float32); L[OY:OY+700,OX:OX+500]=(rim*art)[...,None]*np.array([1,.9,.45],np.float32); add(c,L*.8)
    put(c,src,M,OX,OY)
    fr=np.zeros((700,500),np.float32); fr[575:]=1; fr[478:535,45:340]=(src[478:535,45:340].min(2)>.55); fr[:100,:100]=1; fr[60:108,412:462]=1; put(c,src,fr*RM,OX,OY); return c
def kiroshi(card,eyes,R=13,atk=0,rot=0):
    c=canvas(); shadow(c); put(c,f(card),RM,OX,OY); ir=f(kir[268-78:268+78,241-78:241+78]); 
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32); L=np.zeros((H,W,3),np.float32); vio=np.array([1.,.32,.72],np.float32); pk=np.array([1.,.78,.95],np.float32)
    for j,(ex,ey) in enumerate(eyes):
        x,y=ex+OX,ey+OY; d=np.hypot(xx-x,yy-y); r=R*(1 if j==0 else .8); s=1 if j==0 else .75
        q=cv2.resize(ir,(int(2*r),int(2*r)),interpolation=cv2.INTER_AREA); a=np.zeros(q.shape[:2],np.float32); cv2.circle(a,(int(r),int(r)),int(r*.92),1,-1,cv2.LINE_AA); put(c,np.clip(q*1.9,0,1),a*(.95 if j==0 else .7),int(x-r),int(y-r))
        L+=np.exp(-(d/(r*.38))**2)[...,None]*pk*1.0*s+np.exp(-(d/(r*1.5))**1.4)[...,None]*vio*.75*s+np.exp(-d/(r*4.6))[...,None]*vio*.33*s
        L+=(np.exp(-((yy-y)/1.7)**2)*np.exp(-np.abs(xx-x)/(r*4.2)))[...,None]*pk*.85*s
        if j==0:
            an=np.arctan2(yy-y,xx-x); seg=((np.floor((an+3.1416)/.262)%4)!=0); L+=(np.exp(-((d-r*2.1)/1.0)**2)*seg)[...,None]*vio*.75; L+=(np.exp(-((d-r*2.75)/.8)**2)*(np.abs(np.sin(an*2))>.93))[...,None]*pk*.9
            # what the eye sees: a thin scan beam out of the card
            bm=np.clip(1-np.abs((yy-y)-(xx-x)*.10)/(np.abs(xx-x)*.16+2),0,1)*(xx>x)*np.exp(-(xx-x)/330); L+=bm[...,None]*vio*.20*(.75+.25*np.sin(yy*1.1))[...,None]
    add(c,L); return c
if __name__=='__main__':
    mh=cv2.imread('mh.png',0); R=[mantis(reb),sandy(hus,mh),kiroshi(hus,[(258,163),(292,164)],8.5)]
    for n,r in zip(('A','B','C'),R): cv2.imwrite(f'r{n}.png',(np.clip(r,0,1)*255).astype(np.uint8))
    cv2.imwrite('v.png',cv2.resize((np.clip(np.hstack(R),0,1)*255).astype(np.uint8),(2100,840),interpolation=cv2.INTER_AREA))
