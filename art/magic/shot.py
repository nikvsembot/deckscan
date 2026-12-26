import sys
from mk import build
from playwright.sync_api import sync_playwright
SZ={'W':(1440,810,1),'S':(844,390,2),'P':(390,844,2)}
def go(items):
    with sync_playwright() as p:
        b=p.chromium.launch(args=['--no-sandbox','--allow-file-access-from-files'])
        for mode,bg,name,th in items:
            w,h,d=SZ[mode];build(mode,bg,'/home/claude/mg/t.html',th);g=b.new_page(viewport=dict(width=w,height=h),device_scale_factor=d);g.goto('file:///home/claude/mg/t.html');g.wait_for_timeout(250);g.screenshot(path=f'/home/claude/mg/{name}.png');g.close()
if __name__=='__main__':
    bg='linear-gradient(#26302b,#3a3626)';go([(m,bg,'t_'+m,'') for m in 'WSP'])
