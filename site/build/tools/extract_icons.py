# usage: python3 -I extract_icons.py <chunk.js> <out.json> name=var ...
import re, sys, json
src = open(sys.argv[1], encoding='utf-8').read()
j = src.find('65389:function'); body = src[j:]
out = {}
def attrs_to_str(a):
    pairs = re.findall(r'(\w+):"([^"]*)"', a)
    conv = {'strokeWidth':'stroke-width','strokeLinecap':'stroke-linecap','strokeLinejoin':'stroke-linejoin','fillRule':'fill-rule','clipRule':'clip-rule','clipPath':'clip-path','fillOpacity':'fill-opacity','strokeOpacity':'stroke-opacity'}
    return ' '.join(f'{conv.get(k,k)}="{v}"' for k, v in pairs if k not in ('className',))
for spec in sys.argv[3:]:
    name, var = spec.split('=')
    m = re.search(r'[,;\s]' + re.escape(var) + r'=C=>\{let\{className:e,pathClassName:t\}=C;return(.*?)\}(?=,\w{1,3}=C=>|;)', body, re.S)
    if not m: out[name] = None; continue
    code = m.group(1)
    # svg attrs
    svg = re.search(r'jsxs?\)\("svg",\{(.*?)children:', code, re.S)
    parts = []
    for el in re.finditer(r'jsxs?\)\("(path|g|circle|rect|line|polyline)",\{(.*?)(?:children:|\}\))', code, re.S):
        tag, a = el.groups()
        has_cls = 'className:t' in a
        parts.append((tag, attrs_to_str(a), has_cls))
    # naive nesting: g wraps following elements
    inner = ''; open_g = 0
    for tag, a, has_cls in parts:
        if tag == 'g': inner += f'<g {a}>'; open_g += 1
        else: inner += f'<{tag} {a}{" data-path" if has_cls else ""}/>'
    inner += '</g>' * open_g
    out[name] = f'<svg {attrs_to_str(svg.group(1))}>{inner}</svg>'
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
for k, v in out.items(): print(k, (v or 'NOT FOUND')[:160])
