// Spanish toggle for Pallet Tracker.
// The app is written in English. When Spanish is on, this file swaps every label and message
// for Spanish as the screen draws. Item names, codes, prices and anything you type are left alone.
// Each phone remembers its own choice.
(() => {
let lang = 'en';
try { lang = localStorage.getItem('pt.lang') === 'es' ? 'es' : 'en'; } catch(e){}
window.PT_LANG = lang;
document.documentElement.lang = lang;

// ---------- exact phrases ----------
const ES = {
  // top bar, tabs, sync
  'Scan': 'Escanear', 'Items': 'Artículos', 'Pallets': 'Tarimas', 'Numbers': 'Números',
  'Starting…': 'Iniciando…', 'Live': 'En vivo', 'Loading…': 'Cargando…', 'Sync error': 'Error de sincronización',
  'Offline': 'Sin conexión', 'Reconnecting…': 'Reconectando…', 'Signed out': 'Sesión cerrada', 'Not set up': 'Sin configurar',
  // sign in
  'Sign in': 'Iniciar sesión', 'Use the email and password set up for you in Supabase.': 'Usa el correo y la contraseña que te crearon en Supabase.',
  'Email': 'Correo', 'Password': 'Contraseña', 'Wrong email or password.': 'Correo o contraseña incorrectos.',
  'Almost there': 'Ya casi',
  'Open config.js and paste your Supabase Project URL and anon key. Then reload.': 'Abre config.js y pega la URL del proyecto y la clave anon de Supabase. Luego recarga.',
  'Could not load the database library. Check your connection and reload.': 'No se pudo cargar la base de datos. Revisa tu conexión y recarga.',
  // scan screen
  'Scan a box': 'Escanea una caja',
  'Scan the barcode, or just snap the box. Known items open. New ones get added.': 'Escanea el código de barras o tómale foto a la caja. Si ya existe, se abre. Si es nuevo, se agrega.',
  'Scan barcode': 'Escanear código', 'Snap the box': 'Foto a la caja', 'Stop scanner': 'Detener escáner', 'Look up': 'Buscar',
  'Read barcode from a photo': 'Leer código desde una foto', 'No barcode? Make a label': '¿Sin código? Crea una etiqueta',
  'Sold today': 'Vendido hoy', '+ New pallet': '+ Nueva tarima', 'Recently added': 'Agregados recientemente',
  'Nothing yet. Add a pallet, then scan your first box.': 'Nada todavía. Agrega una tarima y escanea tu primera caja.',
  'Type code or use a scanner': 'Escribe el código o usa un escáner', 'Barcode': 'Código de barras',
  'Starting camera…': 'Abriendo la cámara…', 'Scanner did not load. Check your connection or type the code.': 'El escáner no cargó. Revisa tu conexión o escribe el código.',
  'Hold the barcode inside the box.': 'Pon el código de barras dentro del recuadro.',
  'Camera blocked. Allow camera for this app in iPhone Settings, or use Snap the box.': 'Cámara bloqueada. Permite la cámara para esta app en Configuración del iPhone, o usa Foto a la caja.',
  'Reading barcode…': 'Leyendo el código…',
  "Couldn't read it. Fill the frame with the barcode and avoid glare. Or type the numbers.": 'No se pudo leer. Acerca el código, evita reflejos, o escribe los números.',
  'Found it.': 'Encontrado.', 'New barcode. Add a pallet first.': 'Código nuevo. Primero agrega una tarima.', 'New code. Add it.': 'Código nuevo. Agrégalo.',
  'New barcode. Looking it up…': 'Código nuevo. Buscándolo…', 'New barcode': 'Código nuevo', 'Found online.': 'Encontrado en línea.',
  'Seen this code before.': 'Ya habías registrado este código.', 'Not found online. Snap the box to identify it.': 'No se encontró en línea. Tómale foto a la caja para identificarla.',
  'This barcode is in more than one pallet. Pick one.': 'Este código está en más de una tarima. Elige una.', 'Add to another pallet': 'Agregar a otra tarima',
  'Reading the box…': 'Leyendo la caja…', 'Looking at your photo. This takes a few seconds.': 'Revisando tu foto. Tarda unos segundos.',
  // items tab
  'Search name, code, spot': 'Buscar nombre, código, lugar', 'Search items': 'Buscar artículos', 'In stock': 'En existencia', 'Sold out': 'Agotado',
  'All': 'Todos', 'All pallets': 'Todas las tarimas', 'Pallet filter': 'Filtro de tarima', 'No items match.': 'Ningún artículo coincide.',
  'Export items CSV': 'Exportar artículos (CSV)', 'Export sales CSV': 'Exportar ventas (CSV)', 'No pallet': 'Sin tarima',
  // pallets tab
  'Edit': 'Editar', 'Cost': 'Costo', 'Units · each': 'Unidades · c/u', 'Net sales': 'Ventas netas', 'See items': 'Ver artículos',
  'No pallets yet. Add the first one with what you paid, delivery included.': 'Aún no hay tarimas. Agrega la primera con lo que pagaste, incluyendo el envío.',
  // numbers tab
  "Profit = sales minus fees minus each sold unit's share of its pallet cost.": 'Ganancia = ventas menos comisiones menos la parte del costo de la tarima de cada unidad vendida.',
  'Invested': 'Invertido', 'Sales': 'Ventas', 'Fees': 'Comisiones', 'Cash vs invested': 'Efectivo vs invertido', 'Units in stock': 'Unidades en existencia',
  'Stock at cost': 'Inventario al costo', 'Sales by channel': 'Ventas por canal', 'Latest sales': 'Últimas ventas', 'No sales yet.': 'Sin ventas todavía.',
  'Suggested asking price': 'Precio de venta sugerido',
  'When a scan finds the product online, asking price starts at this % of the lowest retail price. Saved on this device.': 'Cuando se encuentra el producto en línea, el precio de venta empieza en este % del precio de tienda más bajo. Se guarda en este teléfono.',
  '% of retail': '% del precio de tienda', 'Percent of retail': 'Porcentaje del precio de tienda', 'Save': 'Guardar', 'Refresh data': 'Actualizar datos', 'Sign out': 'Cerrar sesión',
  // item page
  'Left': 'Quedan', 'Cost each': 'Costo c/u', 'Asking': 'Precio', 'Record sale': 'Registrar venta', 'Label': 'Etiqueta',
  '+1 unit found': '+1 unidad encontrada', 'Find stock photo': 'Buscar foto', 'Change photo': 'Cambiar foto', 'Not sold yet.': 'Aún no vendido.',
  'Undo': 'Deshacer', 'Tap to confirm': 'Toca para confirmar', 'Tap again to delete for good': 'Toca otra vez para borrar definitivamente', 'Close': 'Cerrar',
  // item form
  'New item': 'Nuevo artículo', 'Edit item': 'Editar artículo',
  'Found online. Check the details, then save.': 'Encontrado en línea. Revisa los datos y guarda.',
  "You've logged this code before. Details filled in from then.": 'Ya registraste este código antes. Los datos se llenaron de esa vez.',
  'Factory code, not in any barcode database. Checking Google below, or tap': 'Código de fábrica, no está en ninguna base de datos. Buscando en Google abajo, o toca',
  'Not in the barcode database. Checking Google below, or tap': 'No está en la base de datos de códigos. Buscando en Google abajo, o toca',
  'Free online lookups are used up for today. Add the details below.': 'Ya se usaron las búsquedas gratis de hoy. Agrega los datos abajo.',
  "Couldn't reach the lookup service. Add the details below.": 'No se pudo conectar al servicio de búsqueda. Agrega los datos abajo.',
  'Identify from photo': 'Identificar con foto', 'Check prices': 'Ver precios', 'Made automatically for this pallet': 'Se crea automáticamente para esta tarima',
  'Look up online': 'Buscar en línea', 'Looking up…': 'Buscando…', 'What is it': '¿Qué es?', 'e.g. Adjustable dumbbell set': 'ej. Juego de mancuernas ajustables',
  'Brand': 'Marca', 'Optional': 'Opcional', 'Pallet': 'Tarima', 'Units': 'Unidades', 'Asking price': 'Precio de venta',
  "Where it's stored": 'Dónde está guardado', 'e.g. Garage shelf B': 'ej. Repisa B del garaje', 'Notes': 'Notas',
  'Condition, missing parts, size…': 'Condición, piezas faltantes, tamaño…', 'Save changes': 'Guardar cambios', 'Save item': 'Guardar artículo',
  'Save and make label': 'Guardar y crear etiqueta', 'Delete item': 'Borrar artículo', 'Search this code:': 'Buscar este código:', 'Search this name:': 'Buscar este nombre:',
  'Give it a name.': 'Ponle un nombre.',
  'Searching Google for this code…': 'Buscando este código en Google…', 'No store listings mention this code. Snap the box instead.': 'Ninguna tienda menciona este código. Mejor tómale foto a la caja.',
  'Found on Google. Tap the one that matches:': 'Encontrado en Google. Toca el que coincida:', "Couldn't search Google right now.": 'No se pudo buscar en Google ahorita.',
  'Searching for photos…': 'Buscando fotos…', 'Tap the one that matches your item:': 'Toca la que coincida con tu artículo:', 'None of these': 'Ninguna de estas',
  'Saving photo…': 'Guardando foto…', 'No photos found for that name. Try a shorter or more general name.': 'No se encontraron fotos con ese nombre. Prueba un nombre más corto o general.',
  "Couldn't search for photos. Check your connection.": 'No se pudieron buscar fotos. Revisa tu conexión.',
  'Your sign-in expired. Sign out and back in.': 'Tu sesión expiró. Cierra sesión y vuelve a entrar.',
  'Your sign-in expired. Sign out and back in, then try again.': 'Tu sesión expiró. Cierra sesión, vuelve a entrar e inténtalo otra vez.',
  'Stock photos need your Serper key added in Supabase (Edge Functions > Secrets, name SERPER_API_KEY).': 'Las fotos necesitan tu clave de Serper en Supabase (Edge Functions > Secrets, nombre SERPER_API_KEY).',
  'The Serper key in Supabase was rejected. Check it in Edge Functions > Secrets.': 'La clave de Serper en Supabase fue rechazada. Revísala en Edge Functions > Secrets.',
  'Photo search is busy. Try again in a moment.': 'La búsqueda de fotos está ocupada. Inténtalo en un momento.',
  "Stock photo search isn't set up yet in Supabase.": 'La búsqueda de fotos aún no está configurada en Supabase.', 'Add a name first, then search.': 'Primero agrega un nombre y luego busca.',
  'Checking Google Shopping prices…': 'Revisando precios en Google Shopping…', 'Add a name first, then check prices.': 'Primero agrega un nombre y luego revisa precios.',
  "Price check isn't set up yet in Supabase.": 'La revisión de precios aún no está configurada en Supabase.', "Couldn't check prices right now.": 'No se pudieron revisar los precios ahorita.',
  'No Google Shopping prices for that name. Try a shorter, more general name and tap Check prices again.': 'No hay precios en Google Shopping para ese nombre. Prueba un nombre más corto o general y toca Ver precios otra vez.',
  'Photo ID needs your Anthropic API key added in Supabase (Edge Functions > Secrets).': 'Identificar con foto necesita tu clave de Anthropic en Supabase (Edge Functions > Secrets).',
  'The Anthropic API key in Supabase was rejected. Check it in Edge Functions > Secrets.': 'La clave de Anthropic en Supabase fue rechazada. Revísala en Edge Functions > Secrets.',
  "Photo ID isn't set up yet in Supabase.": 'Identificar con foto aún no está configurado en Supabase.', 'The AI is busy. Try again in a moment.': 'La IA está ocupada. Inténtalo en un momento.',
  "Couldn't reach photo ID. Check your connection.": 'No se pudo conectar para identificar la foto. Revisa tu conexión.',
  "Couldn't identify that photo. Try again closer, with the printed side in frame.": 'No se pudo identificar la foto. Inténtalo más de cerca, con el lado impreso a la vista.',
  "Couldn't read that photo. Try again.": 'No se pudo leer la foto. Inténtalo otra vez.',
  'Found online. Blank fields were filled in.': 'Encontrado en línea. Se llenaron los campos vacíos.', 'Not found online.': 'No se encontró en línea.',
  'Free lookups are used up for today.': 'Ya se usaron las búsquedas gratis de hoy.', "Couldn't reach the lookup service.": 'No se pudo conectar al servicio de búsqueda.',
  'Only store barcodes (numbers) can be looked up.': 'Solo se pueden buscar códigos de tienda (números).',
  'That barcode is already in this pallet. Open it and tap +1 unit instead.': 'Ese código ya está en esta tarima. Ábrelo y toca +1 unidad.',
  'This has sales attached. Undo the sales first.': 'Esto tiene ventas registradas. Primero deshaz las ventas.',
  'Could not save. Check your connection and try again.': 'No se pudo guardar. Revisa tu conexión e inténtalo otra vez.',
  // pallet form
  'New pallet': 'Nueva tarima', 'Add the pallet first. Then the item goes in.': 'Primero agrega la tarima. Luego el artículo.',
  'Short name': 'Nombre corto', 'e.g. Amazon mixed home goods': 'ej. Artículos mixtos de Amazon para el hogar', 'Bought from': 'Comprado en',
  'e.g. Liquidation warehouse on 290': 'ej. Bodega de liquidación en la 290', 'Date bought': 'Fecha de compra', 'Total paid (incl. delivery)': 'Total pagado (con envío)',
  'Cost splits evenly across every unit you add to this pallet. It updates as you add items.': 'El costo se reparte igual entre cada unidad de esta tarima. Se actualiza al agregar artículos.',
  'Create pallet': 'Crear tarima', 'Save pallet': 'Guardar tarima', 'Enter what you paid.': 'Escribe cuánto pagaste.',
  // sale form
  'Where': 'Dónde', 'In person': 'En persona', 'Other': 'Otro', 'Damaged / kept': 'Dañado / me lo quedé', 'Total price': 'Precio total',
  'Fees or shipping': 'Comisiones o envío', 'Date': 'Fecha', 'Save sale': 'Guardar venta', 'Enter the price.': 'Escribe el precio.',
  // label
  'Building label…': 'Creando etiqueta…', 'Share or save': 'Compartir o guardar', 'Print': 'Imprimir', 'Back to item': 'Volver al artículo',
  "Sized for 2.25 × 1.25 in thermal labels. Share it to your label printer's app, or print directly if your printer supports AirPrint.": 'Tamaño para etiquetas térmicas de 2.25 × 1.25 in. Compártela a la app de tu impresora, o imprime directo si tu impresora tiene AirPrint.',
  'Could not build the label. Check your connection and try again.': 'No se pudo crear la etiqueta. Revisa tu conexión e inténtalo otra vez.',
  // toasts
  'Saved': 'Guardado', 'Pallet saved': 'Tarima guardada', 'Sale saved': 'Venta guardada', 'Photo saved': 'Foto guardada',
  'Photo added. Save the item to keep it.': 'Foto agregada. Guarda el artículo para conservarla.', 'Sale removed': 'Venta borrada', 'Item deleted': 'Artículo borrado',
  'Enter 1 to 100': 'Escribe de 1 a 100', 'Printing not available. Use Share instead.': 'No se puede imprimir. Usa Compartir.',
};

// ---------- phrases with numbers or names in them ----------
const R = s => s.replace(/(\$[\d,.]+) to (\$[\d,.]+)/g, '$1 a $2');
const CONF = s => s.replace(' (low confidence, double-check it)', ' (poca seguridad, revísalo)').replace(' (fairly sure)', ' (bastante seguro)');
const CH = s => s.replace(/\bIn person\b/g, 'En persona').replace(/\bDamaged \/ kept\b/g, 'Dañado / me lo quedé').replace(/(^| · )Other( · |$)/g, '$1Otro$2');
const PATTERNS = [
  [/^(\d+) of (\d+) left$/, (m, a, b) => `Quedan ${a} de ${b}`],
  [/^(\d+) of (\d+)$/, (m, a, b) => `${a} de ${b}`],
  [/^(\d+) items? · (.+)$/, (m, n, v) => `${n} artículo${n === '1' ? '' : 's'} · ${v}`],
  [/^(\d+) items?$/, (m, n) => `${n} artículo${n === '1' ? '' : 's'}`],
  [/^(\d+) of (\d+) sold · (\d+)% of cost back · (.+)$/, (m, a, b, p, rest) => `${a} de ${b} vendidos · ${p}% del costo recuperado · ` + rest.replace(/^profit (.+)$/, 'ganancia $1').replace(/^(.+) to break even$/, 'faltan $1 para recuperar')],
  [/^Up (.+) on what's sold$/, (m, v) => `Ganancia de ${v} en lo vendido`],
  [/^Down (.+) on what's sold$/, (m, v) => `Pérdida de ${v} en lo vendido`],
  [/^Signed in as (.+)$/, (m, e) => `Sesión iniciada como ${e}`],
  [/^Pallet (P\d+)$/, (m, c) => `Tarima ${c}`],
  [/^Pallet (P\d+) created$/, (m, c) => `Tarima ${c} creada`],
  [/^Edit pallet (.+)$/, (m, c) => `Editar tarima ${c}`],
  [/^Added (\S+)$/, (m, c) => `Agregado ${c}`],
  [/^Now (\d+) units$/, (m, n) => `Ahora ${n} unidades`],
  [/^Suggested price set to (.+)% of retail$/, (m, n) => `Precio sugerido: ${n}% del precio de tienda`],
  [/^Sold: (.+)$/, (m, n) => `Vendido: ${n}`],
  [/^Units \((\d+) left\)$/, (m, n) => `Unidades (quedan ${n})`],
  [/^Cost of (\d+) units?: (.+)$/, (m, n, rest) => `Costo de ${n} unidad${n === '1' ? '' : 'es'}: ${rest}`],
  [/^Profit (\$[\d,.]+)$/, (m, v) => `Ganancia ${v}`],
  [/^Loss (\$[\d,.]+)$/, (m, v) => `Pérdida ${v}`],
  [/^Units must be 1 to (\d+)\.$/, (m, n) => `Las unidades deben ser de 1 a ${n}.`],
  [/^(\d+) already sold\. Units can't go below that\.$/, (m, n) => `Ya se vendieron ${n}. Las unidades no pueden ser menos.`],
  [/^Label: (.+)$/, (m, c) => `Etiqueta: ${c}`],
  [/^Got (\S+)$/, (m, c) => `Leído: ${c}`],
  [/^Found it: (.+)$/, (m, c) => `Encontrado: ${c}`],
  [/^Identified: (.+)$/, (m, c) => `Identificado: ${c}`],
  [/^Looking up (.+) online…$/, (m, c) => `Buscando ${c} en línea…`],
  [/^Code (\S+)$/, (m, c) => `Código ${c}`],
  [/^Name filled from (.+)\. Checking prices and finding photos…$/, (m, s) => `Nombre tomado de ${s}. Revisando precios y buscando fotos…`],
  [/^Identified from your photo(.*)\. Check the details and the barcode, then save\.$/, (m, c) => `Identificado con tu foto${CONF(c)}. Revisa los datos y el código de barras, y guarda.`],
  [/^Identified from your photo(.*)\. Retail price is an AI estimate\. Check, then save\.$/, (m, c) => `Identificado con tu foto${CONF(c)}. El precio de tienda es un cálculo de la IA. Revisa y guarda.`],
  [/^Google Shopping, (\d+) listings?: typical (.+), middle (.+)\. Asking price set to (.+) \((.+)% of the low end\)\.$/, (m, n, rng, mid, sp, p) => `Google Shopping, ${n} anuncio${n === '1' ? '' : 's'}: normalmente ${R(rng)}, punto medio ${mid}. Precio de venta: ${sp} (${p}% del precio más bajo).`],
  [/^(Retail|Est\. retail|Google Shopping) (\$[\d,.]+(?: to \$[\d,.]+)?)(?: · suggested (.+) \((.+)%\))?$/, (m, k, rng, sp, p) => `${k === 'Retail' ? 'Precio de tienda' : k === 'Est. retail' ? 'Precio de tienda estimado' : 'Google Shopping'} ${R(rng)}${sp ? ` · sugerido ${sp} (${p}%)` : ''}`],
  [/^(.+) for (\d+)$/, (m, v, n) => /^\$/.test(v) ? `${v} por ${n}` : m],
];

function tr(s){
  if (lang !== 'es' || !s) return s;
  const lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0], core = s.trim();
  if (!core) return s;
  if (Object.prototype.hasOwnProperty.call(ES, core)) return lead + ES[core] + tail;
  for (const [re, fn] of PATTERNS){ const m = core.match(re); if (m){ const out = fn(...m); if (out !== core) return lead + out + tail; } }
  if (core.includes(' · ')) { const out = CH(core.replace(/\b(\d+) units\b/g, '$1 unidades').replace(/\bfees (\$)/g, 'comisiones $1')); if (out !== core) return lead + out + tail; }
  return s;
}
window.PT_T = tr;

// ---------- apply to the page ----------
const ATTRS = ['placeholder', 'aria-label', 'title'];
function translateTree(root){
  if (lang !== 'es' || !root) return;
  if (root.nodeType === 3){ if (root.parentElement && root.parentElement.closest('[data-notr]')) return; const v = tr(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
  if (root.nodeType !== 1 || root.closest('script,style,#langbtn,[data-notr]')) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let n; const nodes = [];
  while ((n = w.nextNode())) nodes.push(n);
  for (const t of nodes){ if (t.parentElement && t.parentElement.closest('script,style,textarea,[data-notr]')) continue; const v = tr(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v; }
  const els = root.querySelectorAll ? [root, ...root.querySelectorAll('[placeholder],[aria-label],[title]')] : [];
  for (const e of els) for (const a of ATTRS){ const v = e.getAttribute && e.getAttribute(a); if (v){ const t = tr(v); if (t !== v) e.setAttribute(a, t); } }
}
if (lang === 'es'){
  new MutationObserver(list => {
    for (const m of list){
      if (m.type === 'characterData') translateTree(m.target);
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); const t = tr(v); if (t !== v) m.target.setAttribute(m.attributeName, t); }
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  addEventListener('DOMContentLoaded', () => translateTree(document.body));
}

// ---------- the ES / EN button ----------
addEventListener('DOMContentLoaded', () => {
  const b = document.getElementById('langbtn'); if (!b) return;
  b.textContent = lang === 'es' ? 'EN' : 'ES';
  b.setAttribute('aria-label', lang === 'es' ? 'Switch to English' : 'Cambiar a español');
  b.addEventListener('click', () => {
    try { localStorage.setItem('pt.lang', lang === 'es' ? 'en' : 'es'); } catch(e){}
    location.reload();
  });
});
})();
