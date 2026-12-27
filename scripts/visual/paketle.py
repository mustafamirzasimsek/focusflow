import os,re,shutil,pathlib,sys
# SITE: açılmış web sürümü, PUB: sayfanın hazır hâli
src=pathlib.Path(os.environ.get('SITE','/tmp/bweb/site')); out=pathlib.Path(os.environ.get('PUB','/tmp/bweb/pub'))
if out.exists(): shutil.rmtree(out)
shutil.copytree(src,out)
n=0
for f in (out/'_expo/static/js/web').glob('*.js'):
    s=f.read_text(encoding='utf-8')
    s,a=re.subn(r'"/(assets/(?:assets|node_modules)/[^"\\]+|_expo/static/js/web/[^"\\]+\.js)"',r'(globalThis.__BUTINO_ROOT__+"\1")',s)
    n+=a; print(f.name[:20],a)
    f.write_text(s,encoding='utf-8')
# '_expo' starts with an underscore, keep names simple for hosting
(out/'_expo/static/js/web').rename(out/'js'); shutil.rmtree(out/'_expo')
for f in (out/'js').glob('*.js'):
    s=f.read_text(encoding='utf-8').replace('__BUTINO_ROOT__+"_expo/static/js/web/','__BUTINO_ROOT__+"js/')
    f.write_text(s,encoding='utf-8')
shutil.rmtree(out/'notifications',ignore_errors=True); (out/'metadata.json').unlink(missing_ok=True)
h=(out/'index.html').read_text(encoding='utf-8')
h=h.replace('lang="en"','lang="tr"').replace('<title>Butino</title>','''<title>Butino 2.3.0 deneme</title>
    <meta name="claude:search" content="Butino 2.3.0 test build: a focus and task app. Try the open-air mode and its dolphin calf Puf from the top of Settings, the task list, Pomodoro, stopwatch, countdowns and themes on a phone. Data stays in this browser.">
    <script>
      // Files are found from where this page was served; the app itself expects to start at "/".
      globalThis.__BUTINO_ROOT__ = new URL('.', document.baseURI).href;
      window.addEventListener('error', function (e) {
        var root = document.getElementById('root');
        if (root && !root.firstElementChild) {
          var p = document.getElementById('load-error');
          if (p) { p.hidden = false; p.querySelector('code').textContent = (e.message || 'dosya yüklenemedi'); }
        }
      }, true);
    </script>''')
h=h.replace('href="/favicon.ico"','href="favicon.ico"').replace('src="/_expo/static/js/web/','src="js/')
h=h.replace('<div id="root"></div>','''<div id="root"></div>
    <p id="load-error" hidden style="position:fixed;inset:auto 16px 16px;font:15px/1.5 system-ui;color:#14161a;background:#fff;padding:12px;border-radius:8px">Butino açılamadı. Bu satırı bana gönderebilirsin: <code></code></p>
    <script>
      // The deferred scripts below keep their resolved addresses; the router then reads "/".
      document.addEventListener('readystatechange', function go() {
        if (document.readyState !== 'interactive') return;
        document.removeEventListener('readystatechange', go);
        try { history.replaceState(null, '', '/'); } catch (err) { console.warn(err); }
      });
    </script>''')
(out/'index.html').write_text(h,encoding='utf-8')
print('patched',n)
# --- flatten for hosting
import base64
# Yazılar ve Açık Hava'nın resimleri. Listede olmayan dosya sayfaya girmez, adı yazılır.
used=set(sys.argv[1:]) or {'IBMPlexMono_400Regular','IBMPlexMono_500Medium','IBMPlexMono_600SemiBold','IBMPlexMono_700Bold','PixelifySans_700Bold','butino-air-regular','butino-air-bold','meadow','meadow-night','aurora','cloud-a','cloud-b','rays','caustic','gate-day','gate-night'}
(out/'f').mkdir(); (out/'s').mkdir()
for f in (out/'js').glob('*.js'):
    s=f.read_text(encoding='utf-8')
    def rep(m):
        p=out/m.group(1); base=p.name.split('.')[0]
        if p.suffix=='.png':
            return '"data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode()+'"'
        d='s' if p.suffix=='.wav' else 'f'
        if d=='f' and base not in used and '/open-air/puf/' not in m.group(1): print('unused',base)
        else: shutil.copy(p,out/d/(base+p.suffix))
        return '(globalThis.__BUTINO_ROOT__+"%s/%s%s")'%(d,base,p.suffix)
    s=re.sub(r'\(globalThis\.__BUTINO_ROOT__\+"(assets/[^"]+)"\)',rep,s)
    f.write_text(s,encoding='utf-8')
shutil.rmtree(out/'assets')
names={}
for f in list((out/'js').glob('*.js')):
    new=f.name.split('-')[0].strip('_')
    if f.name.startswith('_layout'): new='layout' if 'tabs.js' in names.values() else 'tabs'
    if f.name.startswith('glass'): new='glass-layer'
    names[f.name]=new+'.js'
assert len(set(names.values()))==len(names),names
for f in list((out/'js').glob('*.js'))+[out/'index.html']:
    s=f.read_text(encoding='utf-8')
    for a,b in names.items(): s=s.replace('js/'+a,'js/'+b)
    f.write_text(s,encoding='utf-8')
for a,b in names.items(): (out/'js'/a).rename(out/'js'/b)
print(names)
