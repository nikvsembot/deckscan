import cv2,numpy as np,sys; sys.path.insert(0,'/home/claude/ml'); from cut import mask
W,H=1000,1200
def crop(f,i): return cv2.resize(cv2.imread(f)[0:645,[0,462,925][i]:[0,462,925][i]+462],(500,700),interpolation=cv2.INTER_CUBIC)
def cut(card,box,seeds=None):
    x0,y0,x1,y1=box; a=card[y0:y1,x0:x1]; m=np.maximum(mask(a),mask(a,True)); g=np.full(m.shape,cv2.GC_PR_BGD,np.uint8); g[m>90]=cv2.GC_PR_FGD; g[m>215]=cv2.GC_FGD; g[m<8]=cv2.GC_BGD
    cv2.grabCut(a,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK); r=((g==1)|(g==3)).astype(np.uint8)*255
    n,l,st,_=cv2.connectedComponentsWithStats(r); keep=np.zeros_like(r); 
    for k in range(1,n):
        if st[k,4]>st[1:,4].max()*.08: keep[l==k]=255
    M=np.zeros(card.shape[:2],np.uint8); M[y0:y1,x0:x1]=cv2.GaussianBlur(cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((5,5))),(0,0),1.2); return M
hus,som,san=[crop('s2.jpg',i) for i in range(3)]; low,reb,roy=[crop('s1.jpg',i) for i in range(3)]; wre,kir,gor=[crop('s3.jpg',i) for i in range(3)]
if __name__=='__main__':
    mh=cut(hus,(30,40,468,565)); mr=cut(reb,(32,42,468,470)); cv2.imwrite('mh.png',mh); cv2.imwrite('mr.png',mr)
    cv2.imwrite('v.png',np.hstack([hus,cv2.cvtColor(mh,8),reb,cv2.cvtColor(mr,8)]))
