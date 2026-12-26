import sys,os; from fit import *; cv2.setNumThreads(1)
def job(n):
    s=S(n); a=s.a.copy()
    for g in G_:
        s.a=a.copy(); cv2.imwrite(f'out/{g:02d}-{n:03d}.jpg',(fin(s,GEAR[g][2](s))*255).astype(np.uint8)[:606],[1,90])
G_=[int(x) for x in sys.argv[1].split(',')] if len(sys.argv)>1 else range(20); NS=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else range(107)
if __name__=='__main__':
    from multiprocessing import Pool; os.makedirs('out',exist_ok=True)
    with Pool(2) as p: p.map(job,NS,chunksize=2)
