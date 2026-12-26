from redo import *; cv2.setNumThreads(1)
from PIL import Image,ImageDraw,ImageFont
import glob; f=[p for p in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if p.endswith(('DejaVuSans-Bold.ttf','LiberationSans-Bold.ttf'))][0]; F=lambda z:ImageFont.truetype(f,z)
rs=lambda a,k:cv2.resize(a,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
def job(g):
    crop=lambda a:a; T=[rs(crop(draw(g,n)),.76) for n in(79,4,55,72)]; top=np.vstack([np.hstack(T[:2]),np.hstack(T[2:])]); row=np.hstack([rs(crop(draw(g,n)),.25) for n in(46,14,85,99,21,67)]); pad=np.zeros((row.shape[0],top.shape[1],3),np.float32)+top[2,2]; x=(top.shape[1]-row.shape[1])//2; pad[:,x:x+row.shape[1]]=row; im=np.vstack([np.zeros((84,top.shape[1],3),np.float32)+top[2,2],top,pad]); I=Image.fromarray((im*255).astype(np.uint8)[...,::-1]); ImageDraw.Draw(I).text((34,24),f'{g+1}. {W_[g][0]}',font=F(50),fill=(252,238,10)); I.save(f'whole2/{g+1:02d} {W_[g][0]}.jpg',quality=91); return (rs(crop(T[0]*0+0) if 0 else crop(draw(g,[79,4,55,72,46][g%5])),.40)*255).astype(np.uint8)
if __name__=='__main__':
    from multiprocessing import Pool; os.makedirs('whole2',exist_ok=True)
    with Pool(2) as p: L=p.map(job,range(20),chunksize=1); NEW={2,3,4,5,8,9,10,11,12,13,15,16,17,18,19}
    h,w=L[0].shape[:2]; O=np.full((80+7*(h+46),3*w,3),11,np.uint8)
    for i,a in enumerate(L): y,x=80+(i//3)*(h+46)+46,(i%3)*w; O[y:y+h,x:x+w]=a
    I=Image.fromarray(O[...,::-1]); d=ImageDraw.Draw(I); d.text((24,20),'All 20 gears, new designs',font=F(40),fill=(252,238,10)); [d.text(((i%3)*w+18,80+(i//3)*(h+46)+10),f'{i+1}. {W_[i][0]}',font=F(24),fill=(252,238,10) if i in NEW else (150,150,160)) for i in range(20)]; I.save('whole2/00 All 20 gears - new designs.jpg',quality=90); print(I.size)
