(function () {
  var $ = function (s) { return document.querySelector(s); };
  var clp = function (n) { return "$" + Math.round(n).toLocaleString("es-CL"); };
  var esc = function (s) { var d = document.createElement("div"); d.textContent = s; return d.innerHTML; };
  var CFG = null;

  function habiles(desde, n, feriados) {
    var d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
    while (n > 0) {
      d.setDate(d.getDate() + 1);
      var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      if (d.getDay() !== 0 && d.getDay() !== 6 && (feriados || []).indexOf(iso) < 0) n--;
    }
    return d;
  }
  var fecha = function (d) { return d.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }); };
  function despacho(precio) { return precio >= CFG.despacho.gratis_desde ? 0 : CFG.despacho.precio; }

  function api(params, method) {
    if (method === "POST") {
      return fetch(CFG.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(params) }).then(function (r) { return r.json(); });
    }
    var q = Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(CFG.endpoint + "?" + q).then(function (r) { return r.json(); });
  }

  fetch("cajas.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (cfg) {
    CFG = cfg;
    if (cfg.borrador || !cfg.endpoint) {
      var dr = $("#draft"); if (dr) { dr.hidden = false; $("#draftnote").textContent = cfg.nota_borrador || ""; }
    }
    if ($("#pedido")) tienda(); else if ($("#seg")) seguimiento();
  });

  // ---------------- Tienda ----------------
  // Carrusel "Gracias a Mommy Box…": 10 ejemplos, cada uno calculado con una caja real y redondeado hacia abajo.
  function voces() {
    var cont = $("#voces"); if (!cont) return;
    var by = function (id) { return CFG.cajas.filter(function (c) { return c.id === id; })[0]; };
    var ah = function (c) { return c ? c.valor_super - c.precio : 0; };
    var anualPlan = ah(by("plan-anual")), full12 = ah(by("mommy-mensual-full")) * 12, tri = ah(by("mommy-trimestral")),
      tri4 = tri * 4, desp12 = ah(by("despensa-mes")) * 12;
    var col = function (a) { var m = Math.floor(a / 750000 * 2) / 2; return m >= 2 ? "más de " + Math.floor(m) + " mensualidades del colegio" : m >= 1 ? "más de 1 mensualidad del colegio" : "más de media mensualidad del colegio"; };
    var L = [
      [anualPlan >= 2000000, "Lo Barnechea", "Gracias a Mommy Box me ahorro un mes de dividendo al año."],
      [anualPlan >= 2000000, "Vitacura", "Gracias a Mommy Box, ahora que los niños están grandes, los 10 días en la playa en vacaciones nos salen gratis."],
      [full12 >= 800000, "Las Condes", "Gracias a Mommy Box me ahorro las contribuciones de la casa de todo el año."],
      [anualPlan >= 1500000, "La Reina", "Gracias a Mommy Box me ahorro " + col(anualPlan) + " al año."],
      [anualPlan >= 350000, "Providencia", "Gracias a Mommy Box me ahorro " + Math.floor(anualPlan / 350000) + " cuotas del auto al año."],
      [anualPlan >= 1920000, "Ñuñoa", "Gracias a Mommy Box me ahorro el agua, la luz, el gas y el internet de todo el año."],
      [full12 >= 1200000, "Chicureo", "Gracias a Mommy Box me ahorro la luz y el gas de todo el año."],
      [tri >= 375000, "Huechuraba", "Gracias a Mommy Box, con una sola caja Trimestral me ahorro " + col(tri) + "."],
      [desp12 >= 400000, "Peñalolén", "Gracias a Mommy Box, comprando solo la despensa del mes me ahorro " + Math.min(4, Math.floor(desp12 / 200000)) + " cuotas de contribuciones al año."],
      [full12 >= 350000, "La Dehesa", "Gracias a Mommy Box me ahorro " + Math.floor(full12 / 350000) + " cuotas del auto al año con la caja del mes."]
    ];
    var BG = ["bg-peach", "bg-sage-l", "bg-sky-l", "bg-cream"];
    cont.innerHTML = L.filter(function (x) { return x[0]; }).map(function (x, i) {
      return '<figure class="snap-start shrink-0 w-[84%] sm:w-[46%] lg:w-[31.5%] rounded-3xl ' + BG[i % 4] + ' p-7 sm:p-8 flex flex-col justify-between min-h-[230px]"><blockquote class="font-display text-[22px] sm:text-2xl leading-snug">' + esc(x[2]) + '</blockquote><figcaption class="mt-6 text-sm font-medium text-ink/60">Familia de ' + esc(x[1]) + '</figcaption></figure>';
    }).join("");
    var paso = function (d) { var f = cont.firstElementChild; cont.scrollBy({ left: d * (f ? f.offsetWidth + 20 : 300), behavior: "smooth" }); };
    var p = $("#vprev"), n = $("#vnext");
    if (p) p.addEventListener("click", function () { paso(-1); });
    if (n) n.addEventListener("click", function () { paso(1); });
  }

  function tienda() {
    var D = CFG.despacho;
    var set = function (id, t) { var e = $(id); if (e) e.textContent = t; };
    var comunas = D.comunas.join(", ").replace(/, ([^,]*)$/, " y $1");
    set("#cgratis", "Despacho gratis desde " + clp(D.gratis_desde));
    set("#cdias", "En " + D.dias_habiles + " días hábiles");
    set("#hdias", "En " + D.dias_habiles + " días hábiles.");
    set("#fdesp", "Despacho a " + comunas + " en " + D.dias_habiles + " días hábiles: " + clp(D.precio) + ", gratis desde " + clp(D.gratis_desde) + ".");
    D.comunas.forEach(function (c) { var o = document.createElement("option"); o.textContent = c; $("#comuna").appendChild(o); });

 set("#pfuente", (CFG.fuente_super || "Jumbo y Líder") === "Jumbo y Líder" ? "entre Jumbo y Líder" : "en " + CFG.fuente_super);
    set("#cdias", "en " + D.dias_habiles + " días hábiles a " + comunas);
    // Resultado anual: 4 cajas del mes, todos los meses, con el ahorro de la caja del mes que menos ahorra. Siempre hacia abajo.
    var mes = CFG.cajas.filter(function (c) { return c.tamano === "grande" && !/^mix/.test(c.id); });
    var minMes = Math.min.apply(null, mes.map(function (c) { return c.valor_super - c.precio; }));
    var mensual = minMes * 4, anual = mensual * 12, base = "4 cajas del mes";
    // Si existe el plan anual, el resultado se calcula con él (ahorro real de 12 entregas).
    var pa = CFG.cajas.filter(function (c) { return c.entregas === 12; })[0];
    if (pa) { anual = pa.valor_super - pa.precio; mensual = Math.floor(anual / 12); base = "el plan anual (una Mensual Full cada mes)"; }
    if (mes.length) {
      var R = ref(anual), cuotas = Math.floor(anual / AUTO);
      var cuentasMes = CASA.reduce(function (t, x) { return t + x[1]; }, 0);
      // Referencias de Matías (03-12): dividendo o arriendo $2.000.000 al mes; contribuciones $200.000 por cuota, 4 cuotas al año.
      var DIV = 2000000, CONTRIB = 4 * 200000;
      var frases = [];
      if (anual >= DIV) frases.push(Math.floor(anual / DIV) === 1 ? "un mes de dividendo o arriendo al año" : Math.floor(anual / DIV) + " meses de dividendo o arriendo al año");
      // Casa en la playa en temporada (Maitencillo, portalinmobiliario 03-12): $155.000 a $240.000 la noche; se usa $200.000.
      var PLAYA = 10 * 200000;
      if (anual >= PLAYA) frases.push("el arriendo de 10 días en la playa en vacaciones");
      if (anual >= CONTRIB) frases.push("las contribuciones de la casa de todo el año");
      frases.push(R.col + " al año", cuotas + " cuotas del auto al año");
      frases = frases.slice(0, 4);
      set("#hpie", "Con " + base + ": " + clp(anual) + " al año.");
      voces();
      set("#vnota", "Ejemplos de ahorro calculados con nuestras cajas y precios de esta semana, siempre redondeados hacia abajo. Referencias: dividendo o arriendo $2.000.000 al mes; contribuciones $200.000 por cuota (4 al año); casa en la playa $200.000 la noche; colegio $750.000 al mes; cuota del auto " + clp(AUTO) + "; agua $30.000, luz $60.000, gas $40.000 e internet $30.000 al mes.");
      var rot = $("#rot"), k = 0;
      rot.textContent = frases[0];
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) setInterval(function () {
        rot.classList.add("out");
        setTimeout(function () { k = (k + 1) % frases.length; rot.textContent = frases[k]; rot.classList.remove("out"); }, 350);
      }, 3200);
    }
    var ej = mes[0];
    if (ej && $("#boleta")) {
      $("#boleta").innerHTML = '<span class="bt">' + esc(ej.nombre) + '</span>' +
        '<div class="ln"><span>Mejor precio publicado<br><small>' + esc(enSuper()) + '</small></span><s>' + clp(ej.valor_super) + '</s></div>' +
        '<div class="ln"><span>Mommy Box</span><strong>' + clp(ej.precio) + '</strong></div>' +
        '<div class="tot"><span>Te ahorras</span><strong>' + clp(ej.valor_super - ej.precio) + ' (' + Math.floor((1 - ej.precio / ej.valor_super) * 100) + '%)</strong></div>' +
        '<small class="fecha">Revisión del ' + esc(CFG.semana) + '</small>';
    }
    var hoy = new Date(), dom = 7 - hoy.getDay(); if (dom === 7) dom = 0;
    if ($("#reloj")) $("#reloj").innerHTML = dom === 0 ? "Precios válidos <b>hasta hoy</b>" : "Precios de esta semana · quedan <b>" + (dom === 1 ? "1 día" : dom + " días") + "</b>";
    if ($("#reloj")) $("#reloj").hidden = false;

    var G = CFG.grupos || {};
    // Grupos de una sola caja seguidos (Anual, Semestral, Trimestral) se muestran juntos en una fila.
    var filas = [];
    Object.keys(G).forEach(function (gname) {
      var cs = G[gname].map(function (id) { var c = CFG.cajas.filter(function (x) { return x.id === id; })[0]; if (c) c._grupo = gname; return c; }).filter(Boolean);
      if (!cs.length) return;
      var ult = filas[filas.length - 1];
      if (cs.length === 1 && ult && ult.sola) { ult.cs.push(cs[0]); ult.nombre = "Planes largos"; }
      else filas.push({ nombre: gname, cs: cs, sola: cs.length === 1 });
    });
    $("#cajas").innerHTML = filas.map(function (fila) {
      var gname = fila.nombre, cs = fila.cs;
      var g = [gname, gname];
      return '<div class="mt-12 first:mt-0 flex items-baseline justify-between border-b border-black/10 pb-3"><h3 class="font-display text-2xl">' + g[1] + '</h3><span class="text-sm text-ink/50">' + cs.length + (cs.length === 1 ? ' caja' : ' cajas') + '</span></div><div class="mt-6 grid gap-6 ' + (cs.length <= 3 ? 'md:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4') + '">' + cs.map(function (c) {
        var ah = Math.floor((1 - c.precio / c.valor_super) * 100), aho = c.valor_super - c.precio, d = despacho(c.precio);
        var tag = c.proximamente ? "div" : "label";
        var destacada = c.id === "plan-anual";
        return '<' + tag + ' class="caja-t group relative flex flex-col rounded-3xl bg-white ring-1 ' + (destacada ? 'ring-2 ring-pine' : 'ring-black/10') + ' shadow-sm hover:shadow-xl hover:-translate-y-1 transition duration-300 overflow-hidden' + (c.proximamente ? '' : ' cursor-pointer') + '">' +
          (c.proximamente ? '' : '<input type="radio" class="sr-only" name="caja" value="' + esc(c.id) + '">') +
          (destacada ? '<span class="absolute top-4 left-4 z-10 rounded-full bg-pine text-white text-xs font-semibold px-3 py-1">Más ahorro</span>' : '') +
          '<div class="relative bg-cream/70 p-5"><div class="grid grid-cols-3 gap-2">' + (c.fotos || []).slice(0, 6).map(function (f) { return '<div class="aspect-square rounded-xl bg-white overflow-hidden p-2"><img src="' + esc(f) + '" alt="" loading="lazy" class="size-full object-contain group-hover:scale-105 transition duration-500"></div>'; }).join("") + '</div>' +
          '<span class="absolute top-4 right-4 rounded-full bg-tomato text-white font-display text-lg px-3 py-1 shadow-md">-' + ah + '%</span></div>' +
          '<div class="flex flex-col flex-1 p-6">' +
          (fila.sola ? '<p class="text-xs uppercase tracking-[.16em] font-semibold text-tomato">' + esc(c._grupo) + '</p>' : '') +
          '<h3 class="font-display text-2xl tracking-tight' + (fila.sola ? ' mt-1' : '') + '">' + esc(c.nombre) + '</h3>' + (c.bajada ? '<p class="mt-1.5 text-[14.5px] text-ink/60 leading-snug">' + esc(c.bajada) + '</p>' : '') +
          '<dl class="mt-5 space-y-2 text-[15px]">' +
          '<div class="flex justify-between gap-3"><dt class="text-ink/70">Precio supermercado<span class="block text-xs text-ink/45">' + esc(fuenteChica()) + '</span></dt><dd class="text-ink/50 line-through">' + clp(c.valor_super) + '</dd></div>' +
          '<div class="flex justify-between gap-3"><dt class="text-ink/70">Precio Mommy Box</dt><dd class="font-semibold text-lg">' + clp(c.precio) + '</dd></div>' +
          '<div class="flex justify-between items-baseline gap-3 border-t border-black/10 pt-3"><dt class="font-display text-xl text-pine">Ahorras</dt><dd class="font-display text-3xl text-pine tracking-tight">' + clp(aho) + '</dd></div></dl>' +
          (c.precio_mes ? '<p class="mt-3 text-sm font-medium text-ink/80">Equivale a ' + clp(c.precio_mes) + ' al mes, con precio congelado.</p>' : '') +
          (CFG.cuotas_sin_interes > 1 ? '<p class="mt-3 inline-flex self-start rounded-full bg-sage-l text-pine text-[13px] font-semibold px-3 py-1">Paga en hasta ' + CFG.cuotas_sin_interes + ' cuotas sin interés</p>' : '') +
          '<div class="mt-4 flex items-center gap-5 text-sm"><details class="qt"><summary class="cursor-pointer underline underline-offset-4 decoration-black/20 hover:decoration-black">Qué trae</summary><ul class="mt-3 space-y-1 text-ink/75">' + c.productos.map(function (p) { return "<li><span class=\"text-ink/45\">" + p[1] + " ×</span> " + esc(p[0]) + "</li>"; }).join("") + '</ul></details>' +
          '<button type="button" class="vresp underline underline-offset-4 decoration-black/20 hover:decoration-black" data-id="' + esc(c.id) + '">Ver respaldo</button></div>' +
          '<span class="add mt-6 inline-flex justify-center rounded-full py-3.5 font-semibold transition ' + (c.proximamente ? 'bg-black/5 text-ink/45' : 'bg-ink text-white group-hover:bg-tomato') + '">' + (c.proximamente ? 'Próximamente' : 'Agregar al carro') + '</span></div></' + tag + '>';
      }).join("") + '</div>';
    }).join("");

    // Respaldo de precios
    var dlg = $("#resp");
    $("#cajas").addEventListener("click", function (e) {
      var b = e.target.closest(".vresp"); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var c = CFG.cajas.filter(function (x) { return x.id === b.dataset.id; })[0];
      var fs = (c.respaldo || []);
      $("#rtit").textContent = "Respaldo: " + c.nombre;
      $("#rbody").innerHTML = '<p>Mejor precio publicado ' + esc(enSuper()).replace(/^En /, "en ") + ' para cada producto, revisado el ' + esc(CFG.semana) + '. En el súper esta caja suma <b>' + clp(c.valor_super) + '</b>; con Mommy Box pagas <b>' + clp(c.precio) + '</b>.</p>' +
        (fs.length ? '<div class="rgal">' + fs.map(function (f, i) { var p = c.productos[i]; return '<a href="' + esc(CFG.respaldos + f) + '" target="_blank" rel="noopener"><img src="' + esc(CFG.respaldos + f) + '" alt="Captura del precio publicado" loading="lazy"><span>' + (p ? esc(p[0]) : "") + '</span></a>'; }).join("") + '</div>'
          : '<p class="msg">Estamos subiendo las capturas de esta semana. Vuelve en unas horas.</p>');
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    });
    $("#rcerrar").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

    var velo = $("#velo"), dr = $("#carro");
    function abrir() { velo.hidden = false; dr.hidden = false; document.body.classList.add("con-carro"); setTimeout(function () { var n = $("#f-nombre"); if (n && !n.value) n.focus({ preventScroll: true }); }, 50); }
    function cerrar() { velo.hidden = true; dr.hidden = true; document.body.classList.remove("con-carro"); }
    $("#cajas").addEventListener("change", function () { resumen(); abrir(); });
    $("#abrircarro").addEventListener("click", abrir);
    $("#cerrarcarro").addEventListener("click", cerrar);
    velo.addEventListener("click", cerrar);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !dr.hidden) cerrar(); });

    var f = $("#pedido");
    resumen();

    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#error"); err.hidden = true;
      var caja = cajaSel();
      var faltan = [];
      if (!caja) faltan.push("elige una caja");
      [["nombre", "tu nombre"], ["telefono", "tu teléfono"], ["direccion", "la dirección"], ["comuna", "la comuna"]].forEach(function (x) { if (!f[x[0]].value.trim()) faltan.push(x[1]); });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) faltan.push("un correo válido");
      if (f.telefono.value.replace(/\D/g, "").length < 8) { if (faltan.indexOf("tu teléfono") < 0) faltan.push("un teléfono válido"); }
      if (!f.consentimiento.checked) faltan.push("aceptar el aviso de privacidad");
      if (faltan.length) { err.textContent = "Falta: " + faltan.join(", ") + "."; err.hidden = false; return; }
      if (f.web.value) return; // bot

      var datos = { accion: "pedido", caja: caja.id, precio: caja.precio, nombre: f.nombre.value.trim(), telefono: f.telefono.value.trim(),
        email: f.email.value.trim(), direccion: f.direccion.value.trim(), depto: f.depto.value.trim(), comuna: f.comuna.value,
        indicaciones: f.indicaciones.value.trim(), consentimiento: true };
      var b = $("#enviar"); b.disabled = true; b.textContent = "Enviando…";

      var p = CFG.endpoint ? api(datos, "POST") : Promise.resolve(demo(caja, datos));
      p.then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.error) || "No pudimos registrar el pedido.");
        listo(r, caja, datos);
      }).catch(function (x) {
        err.textContent = x.message + " Intenta de nuevo o escríbenos a matias@seamhorizon.com."; err.hidden = false;
        b.disabled = false; b.textContent = "Confirmar y pagar";
      });
    });
  }

  var SV = function (p) { return '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  function tipo(id) {
    if (/^despensa/.test(id)) return { c: "#1F3D2E", svg: SV('<path d="M18 22h28l-3 32H21z"/><path d="M24 22c0-6 3.5-10 8-10s8 4 8 10"/><path d="M22 34h20"/>') };
    if (/^limpieza/.test(id)) return { c: "#3E7A8C", svg: SV('<path d="M24 26h16v28H24z"/><path d="M28 26v-8h8v8"/><path d="M36 14h10l-4 6"/><path d="M48 10l4-2M49 16h5"/>') };
    if (/^cuidado/.test(id)) return { c: "#E0533A", svg: SV('<path d="M32 10c8 12 14 19 14 27a14 14 0 01-28 0c0-8 6-15 14-27z"/><path d="M26 40a7 7 0 006 6"/>') };
    return { c: "#1C1C1A", svg: SV('<path d="M10 24l22-10 22 10v26L32 60 10 50z"/><path d="M10 24l22 10 22-10M32 34v26"/>') };
  }

  function foto(id) { return /^despensa/.test(id) ? "despensa" : /^limpieza/.test(id) ? "limpieza" : /^cuidado/.test(id) ? "cuidado" : "mix"; }
  // Referencias de Matías (03-12): colegio privado $750.000 al mes, plan de celular $10.000 (familia de 4), internet $30.000.
  // Todo se redondea hacia abajo para no prometer más de lo que se ahorra.
  var COL = 750000, CEL = 4 * 10000, NET = 30000, AUTO = 350000;
  var CASA = [["agua", 30000], ["luz", 60000], ["gas", 40000], ["internet", 30000]];
  function tiempo(meses) {
    if (meses >= 24) { var a = Math.floor(meses / 12); return a + " años"; }
    if (meses === 12) return "1 año";
    return meses === 1 ? "1 mes" : meses + " meses";
  }
  function ref(anual) {
    var m = anual / COL, col, colN;
    if (m >= 1 && m - Math.floor(m) >= 0.8) { colN = "Casi " + Math.ceil(m); col = "casi " + Math.ceil(m) + " mensualidades de colegio"; }
    else if (m >= 1) { var f = Math.floor(m), mas = m - f >= 0.1 ? "más de " : ""; colN = (mas ? "Más de " : "") + f; col = mas + (f === 1 ? "1 mensualidad de colegio" : f + " mensualidades de colegio"); }
    else if (m >= 0.5) { colN = "Media"; col = "media mensualidad de colegio"; }
    else { colN = ""; col = ""; }
    return { col: col, colN: colN, net: tiempo(Math.floor(anual / NET)), cel: tiempo(Math.floor(anual / CEL)) };
  }
  // Una sola frase por caja: colegio si alcanza para media mensualidad; si no, meses de internet.
  function equivalencias(anual, meses, semanal) {
    var R = ref(anual);
    var que = R.col ? R.col.replace(" de colegio", " del colegio") : Math.floor(anual / NET) + " meses de internet";
    return (semanal ? "Comprándola todas las semanas" : meses > 1 ? "Comprándola cada " + meses + " meses" : "Comprándola todos los meses") + ", te ahorras <b>" + que + "</b> al año.";
  }

  // "En Jumbo" mientras todos los respaldos sean de Jumbo; "En Jumbo y Líder" cuando haya capturas de ambos.
  function fuenteChica() { return "mejor precio publicado en " + (CFG.fuente_super || "Jumbo y Líder"); }
  function enSuper() { return "En " + (CFG.fuente_super || "Jumbo y Líder"); }
  function cajaSel() {
    var r = document.querySelector('input[name="caja"]:checked');
    return r ? CFG.cajas.filter(function (c) { return c.id === r.value; })[0] : null;
  }

  function resumen() {
    var c = cajaSel();
    $("#ncarro").textContent = c ? "1" : "0";
    if (!c) { $("#res").innerHTML = '<dt style="grid-column:1/-1">Tu carro está vacío. <a href="#ofertas" onclick="document.getElementById(\'cerrarcarro\').click()">Elige una caja</a>.</dt>'; return; }
    var d = despacho(c.precio), tot = c.precio + d;
    var est = habiles(new Date(), CFG.despacho.dias_habiles, CFG.despacho.feriados);
    $("#res").innerHTML = "<dt>" + esc(c.nombre) + "</dt><dd>" + clp(c.precio) + "</dd>" +
      "<dt>Despacho</dt><dd>" + (d ? clp(d) : "Gratis") + "</dd>" +
      "<dt>Te ahorras</dt><dd class=\"verde\">" + clp(c.valor_super - c.precio) + "</dd>" +
      '<dt class="tot">Total a pagar</dt><dd class="tot">' + clp(tot) + "</dd>" +
      '<dt class="cuando">Si pagas hoy, llega a más tardar el ' + fecha(est) + ".</dt>";
  }

  // Modo prueba (sin planilla conectada): el pedido queda solo en este navegador.
  function guardados() { try { return JSON.parse(localStorage.getItem("cajas_prueba") || "{}"); } catch (e) { return {}; } }
  function demo(caja, datos) {
    var n = new Date(), p = function (x) { return String(x).padStart(2, "0"); };
    var r = { ok: true, prueba: true, orden: "PRUEBA-" + p(n.getHours()) + p(n.getMinutes()) + p(n.getSeconds()),
      total: caja.precio + despacho(caja.precio), link_pago: caja.link_pago,
      fecha_despacho: habiles(n, CFG.despacho.dias_habiles, CFG.despacho.feriados).toISOString().slice(0, 10) };
    try { var g = guardados(); g[r.orden] = { orden: r.orden, caja: caja.nombre, estado: "Recibido", email: datos.email.toLowerCase(), fecha_despacho: "", link_pago: caja.link_pago }; localStorage.setItem("cajas_prueba", JSON.stringify(g)); } catch (e) {}
    return r;
  }

  function listo(r, caja, datos) {
    $("#carro").hidden = true; $("#velo").hidden = true; document.body.classList.remove("con-carro");
    [".mb-hero", "#ofertas", ".mb-vuelta", ".mb-nace", "section.border-y", ".hero", ".vuelta"].forEach(function (q) { var e = $(q); if (e) e.hidden = true; });
    $("#listo").hidden = false; window.scrollTo(0, 0);
    $("#onum").textContent = r.orden;
    var fd = r.fecha_despacho ? new Date(r.fecha_despacho + "T12:00:00") : null;
    $("#otxt").textContent = caja.nombre + " por " + clp(r.total) + ". Paga con tarjeta para agendar el despacho a " + datos.comuna +
      (fd ? "; si pagas hoy, llega a más tardar el " + fecha(fd) + "." : ".") + (r.prueba ? " (Pedido de prueba: no se guardó.)" : "");
    var link = r.link_pago || caja.link_pago;
    if (link) { $("#opagar").href = link; } else { $("#opagar").hidden = true; $("#osinlink").hidden = false; }
    $("#oseg").href = "seguimiento.html?orden=" + encodeURIComponent(r.orden);
  }

  // ---------------- Seguimiento ----------------
  var ESTADOS = ["Recibido", "Pagado", "En preparación", "Despachado", "Entregado"];
  var TXT = { "Recibido": "Recibimos tu pedido. Falta el pago.", "Pagado": "Pago recibido. Tu despacho quedó agendado.",
    "En preparación": "Estamos armando tu caja.", "Despachado": "Tu caja va en camino.", "Entregado": "Entregado. ¡Que la disfrutes!",
    "Anulado": "Este pedido fue anulado. Si tienes dudas, escríbenos." };

  function seguimiento() {
    var f = $("#seg"), q = new URLSearchParams(location.search);
    if (q.get("orden")) f.orden.value = q.get("orden");
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#error"); err.hidden = true; $("#estado").hidden = true;
      var o = f.orden.value.trim().toUpperCase(), m = f.email.value.trim();
      if (!o || !m) { err.textContent = "Escribe tu número de pedido y el correo con que compraste."; err.hidden = false; return; }
      if (!CFG.endpoint) {
        var g = guardados()[o];
        if (g && g.email === m.toLowerCase()) { mostrar(g); return; }
        err.textContent = "No encontramos ese pedido. En el borrador solo aparecen los pedidos de prueba hechos en este navegador."; err.hidden = false; return;
      }
      api({ accion: "seguimiento", orden: o, email: m }).then(function (r) {
        if (!r.ok) throw new Error(r.error || "No encontramos ese pedido.");
        mostrar(r);
      }).catch(function (x) { err.textContent = x.message; err.hidden = false; });
    });
  }

  function mostrar(r) {
    var i = ESTADOS.indexOf(r.estado);
    $("#enum").textContent = r.orden + " · " + r.caja;
    $("#etxt").textContent = TXT[r.estado] || r.estado;
    $("#efecha").textContent = r.fecha_despacho ? "Fecha de despacho: " + fecha(new Date(r.fecha_despacho + "T12:00:00")) + "." : "La fecha de despacho se agenda cuando recibimos el pago.";
    $("#esteps").innerHTML = r.estado === "Anulado" ? '<li class="now">Anulado</li>' :
      ESTADOS.map(function (s, k) { return '<li class="' + (k < i ? "done" : k === i ? "now" : "") + '">' + s + "</li>"; }).join("");
    var pg = $("#epagar");
    if (r.estado === "Recibido" && r.link_pago) { pg.href = r.link_pago; pg.hidden = false; } else pg.hidden = true;
    $("#estado").hidden = false;
  }
})();
