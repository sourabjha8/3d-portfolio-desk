const byId = id => document.getElementById(id);
const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

async function get(name) {
  const response = await fetch(name);
  if (!response.ok) throw new Error(name + ' returned ' + response.status);
  return response;
}

function table(parent, labels, entries) {
  const node = element('table');
  const head = node.createTHead().insertRow();
  for (const label of labels) {
    const cell = element('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = node.createTBody();
  for (const entry of entries) {
    const row = body.insertRow();
    for (const value of entry) row.insertCell().textContent = value;
  }
  parent.append(node);
}

try {
  const [colours, type, icons] = await Promise.all(['colors','typography','icons']
    .map(async name => (await get('../tokens/' + name + '.json')).json()));
  const paletteColour = ref => {
    const [palette, shade] = ref.split('/');
    return colours.primitives[palette][shade];
  };
  const resolve = alias => paletteColour(alias.slice(7, -1));
  const semantic = name => resolve(colours.semantic[name].alias);
  const root = document.documentElement.style;
  for (const [role, token] of Object.entries({
    border: 'border.subtle', secondary: 'text.secondary',
    immersive: 'surface.immersive', inverse: 'text.inverse'
  })) root.setProperty('--' + role, semantic('color.' + token));
  document.body.style.backgroundColor = semantic('color.surface.canvas');
  document.body.style.color = semantic('color.text.primary');
  document.querySelector('nav').style.color = semantic('color.brand.primary');
  for (const [palette, shades] of Object.entries(colours.primitives)) {
    const grid = element('div', '', 'palette');
    for (const [shade, hex] of Object.entries(shades)) {
      const swatch = element('div', '', 'swatch');
      const chip = element('span', '', 'swatch-chip');
      chip.style.backgroundColor = hex;
      swatch.append(chip, element('strong', shade), element('code', hex));
      grid.append(swatch);
    }
    byId('palettes').append(element('h3', palette), grid);
  }
  table(byId('aliases'), ['Semantic alias', 'Primitive', 'Status'], Object.entries(colours.semantic)
    .map(([name, value]) => [name, value.alias.slice(7, -1), value.status]));
  table(byId('contrast'), ['Foreground', 'Background', 'Computed contrast'], colours.contrastChecks
    .map(value => [value.foreground, value.background, value.computedRatio.toFixed(2) + ':1']));
  for (const [name, style] of Object.entries(type.desktopStyles)) {
    const row = element('div', '', 'type');
    const sample = element('p', style.size.value >= 48 ? 'Design in motion' : 'A quiet frame for work in motion.', 'sample');
    Object.assign(sample.style, {
      fontFamily: '"' + style.family + '"', fontSize: style.size.value + 'px',
      fontWeight: style.weight, lineHeight: style.lineHeight.value + 'px',
      letterSpacing: style.letterSpacing.value / 100 + 'em', fontStyle: style.fontStyle
    });
    row.append(element('small', name + ' · ' + style.family + ' · ' + style.size.value + '/' +
      style.lineHeight.value + ' px · ' + style.letterSpacing.value + '%', 'meta'), sample);
    byId('styles').append(row);
  }
  table(byId('responsive'), ['Style', 'Desktop px', 'Tablet px', 'Mobile px'], Object.entries(type.responsiveSizes)
    .map(([name, size]) => [name, size.desktop.value, size.tablet.value, size.mobile.value]));
  const svgSources = Object.fromEntries(await Promise.all(icons.specimenInventory.glyphs.map(async name => {
    const source = await (await get('../icons/' + name + '.svg')).text();
    return [name, new DOMParser().parseFromString(source, 'image/svg+xml').documentElement];
  })));
  function glyph(name, size, stroke) {
    const svg = document.importNode(svgSources[name], true);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('stroke-width', stroke * icons.sourceGrid[0] / size);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    return svg;
  }
  for (const name of icons.specimenInventory.glyphs) {
    const group = element('div', '', 'glyph');
    group.append(glyph(name, icons.defaultSize.value, icons.defaultVisibleStroke.value), element('span', name, 'meta'));
    byId('inventory').append(group);
  }
  for (const [name, size] of Object.entries(icons.sizes)) {
    const { value, min, max } = size.targetVisibleStroke;
    const group = element('div', '', 'glyph');
    group.append(glyph('arrow-right', size.visibleSize.value, value ?? min),
      element('span', name + ' · ' + size.visibleSize.value + ' px · ' + (value ?? (min + '–' + max)) + ' px stroke', 'meta'));
    byId('sizes').append(group);
  }
  const hit = element('span', '', 'hit');
  hit.append(glyph('arrow-right', 24, 1.5));
  byId('hit-area').append(hit, element('span', '24 px glyph · 44 × 44 px preferred interactive area', 'meta'));
  byId('status').remove();
} catch (error) {
  byId('status').textContent = 'Specimen assets could not load. Open this page through a local HTTP server.';
  console.error(error);
}
