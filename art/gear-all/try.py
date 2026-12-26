from fit import *
import sys
def sheet(pairs,cols,fn,w=260,y1=600):
    h=int(y1*w/W); O=np.zeros((h*((len(pairs)+cols-1)//cols),w*cols,3),np.uint8)
    for j,(n,g) in enumerate(pairs): o=(draw(n,g)*255).astype(np.uint8)[:y1]; O[(j//cols)*h:(j//cols+1)*h,(j%cols)*w:(j%cols+1)*w]=cv2.resize(o,(w,h),interpolation=cv2.INTER_AREA)
    cv2.imwrite(fn,O)
if 1 and __name__=='__main__': a=[(int(p.split(':')[1]),int(p.split(':')[0])) for p in sys.argv[2].split(',')]; sheet(a,int(sys.argv[1]),'v.png',w=1900//int(sys.argv[1]),y1=590)
