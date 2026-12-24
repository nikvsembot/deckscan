s=open('page.html').read().replace('/*DICE*/',open('dice.js').read());open('demo/index.html','w').write(s)
