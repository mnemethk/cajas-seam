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
  function tienda() {
    var D = CFG.despacho;
    var set = function (id, t) { var e = $(id); if (e) e.textContent = t; };
    var comunas = D.comunas.join(", ").replace(/, ([^,]*)$/, " y $1");
    set("#cgratis", "Despacho gratis desde " + clp(D.gratis_desde));
    set("#cdias", "En " + D.dias_habiles + " días hábiles");
    set("#hdias", "En " + D.dias_habiles + " días hábiles.");
    set("#fdesp", comunas + ". El despacho cuesta " + clp(D.precio) + " y es gratis desde " + clp(D.gratis_desde) + ".");
    D.comunas.forEach(function (c) { var o = document.createElement("option"); o.textContent = c; $("#comuna").appendChild(o); });

 set("#pfuente", (CFG.fuente_super || "Jumbo y Líder") === "Jumbo y Líder" ? "entre Jumbo y Líder" : "en " + CFG.fuente_super);
    set("#cdias", "en " + D.dias_habiles + " días hábiles a " + comunas);
    // Resultado anual: 4 cajas del mes, todos los meses, con el ahorro de la caja del mes que menos ahorra. Siempre hacia abajo.
    var mes = CFG.cajas.filter(function (c) { return c.tamano === "grande" && !/^mix/.test(c.id); });
    var minMes = Math.min.apply(null, mes.map(function (c) { return c.valor_super - c.precio; }));
    var mensual = minMes * 4, anual = mensual * 12;
    if (mes.length) {
      var R = ref(anual), cuotas = Math.floor(anual / AUTO);
      var cuentasMes = CASA.reduce(function (t, x) { return t + x[1]; }, 0);
      var frases = [R.col, cuotas + " cuotas del auto"]; if (cuentasMes <= mensual) frases.push("el agua, la luz, el gas y el internet de todo el año");
      set("#hpie", "Con 4 cajas del mes, todos los meses: " + clp(anual) + " al año.");
      set("#vnota", "Ahorro calculado con 4 cajas del mes: " + clp(mensual) + " al mes, " + clp(anual) + " al año. Referencias: colegio $750.000, cuota del auto " + clp(AUTO) + ", agua $30.000, luz $60.000, gas $40.000 e internet $30.000 al mes.");
      set("#q1", "Gracias a Mommy Box pago " + R.col.replace(" de colegio", " del colegio") + " al año.");
      set("#q2", "Gracias a Mommy Box pago " + cuotas + " cuotas del auto al año.");
      var cuentas = CASA.reduce(function (t, x) { return t + x[1]; }, 0);
      if (cuentas > mensual) { var v3 = $(".v3"); if (v3) v3.hidden = true; }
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
    $("#reloj").innerHTML = dom === 0 ? "Precios válidos <b>hasta hoy</b>" : "Precios de esta semana · quedan <b>" + (dom === 1 ? "1 día" : dom + " días") + "</b>";
    $("#reloj").hidden = false;

    var grupoDe = function (c) { return c.tamano === "familia" ? "familia" : /^mix/.test(c.id) ? "mix" : (c.tamano || "grande") === "chica" ? "chica" : "mes"; };
    var GRUPOS = [["familia", "Para toda la familia", "Despensa, limpieza y cuidado personal para uno o dos meses."], ["mix", "La más completa", "Despensa, limpieza y cuidado personal en una sola caja."], ["mes", "Para el mes", "Lo que una familia usa en un mes."], ["chica", "Para la semana", "Lo justo para una semana, sin llenar la despensa."]];
    $("#cajas").innerHTML = GRUPOS.map(function (g) {
      var cs = CFG.cajas.filter(function (c) { return grupoDe(c) === g[0]; });
      if (!cs.length) return "";
      return '<div class="grupo"><h3>' + g[1] + '</h3><p>' + g[2] + '</p></div><div class="grid">' + cs.map(function (c) {
        var ah = Math.floor((1 - c.precio / c.valor_super) * 100), aho = c.valor_super - c.precio, d = despacho(c.precio);
        return '<label class="caja t-' + foto(c.id) + '"><input type="radio" name="caja" value="' + esc(c.id) + '">' +
          (c.fotos && c.fotos.length ? '<div class="thumb collage n' + Math.min(c.fotos.length, 6) + '">' + c.fotos.slice(0, 6).map(function (f) { return '<img src="' + esc(f) + '" alt="" loading="lazy">'; }).join("") + '<span class="pct">-' + ah + '%</span></div>'
            : '<div class="thumb"><img src="img/caja-' + foto(c.id) + '.jpg" alt="" loading="lazy"><span class="pct">-' + ah + '%</span></div>') +
          '<div class="cb"><h3>' + esc(c.nombre) + '</h3><p class="baj">' + c.productos.length + ' productos · ' + (d ? "despacho " + clp(d) : "despacho gratis") + '</p>' +
          (c.meses > 1
            ? '<p class="ahorro grande">Te ahorras ' + clp(aho) + '</p><div class="precio"><b>' + clp(Math.round(c.precio / c.meses)) + '</b><span class="vs">al mes</span></div>' +
              (CFG.cuotas_sin_interes > 1 ? '<p class="cuotas">' + CFG.cuotas_sin_interes + ' cuotas sin interés de ' + clp(Math.round(c.precio / CFG.cuotas_sin_interes)) + '</p>' : '') +
              '<p class="unpago">' + clp(c.precio) + ' en un pago, para ' + c.meses + ' meses · ' + esc(enSuper()) + ' <s>' + clp(c.valor_super) + '</s></p>'
            : '<div class="precio"><b>' + clp(c.precio) + '</b><span class="vs">' + esc(enSuper()) + ' <s>' + clp(c.valor_super) + '</s></span></div>' +
              '<p class="ahorro">Ahorras ' + clp(aho) + '</p>') +
          '<p class="anual">' + (c.tamano === "chica" ? equivalencias(aho * 52, 0, true) : equivalencias(aho * 12 / (c.meses || 1), c.meses)) + '</p>' +
          '<div class="mas"><details><summary>Qué trae</summary><ul>' + c.productos.map(function (p) { return "<li><span>" + p[1] + " ×</span>" + esc(p[0]) + "</li>"; }).join("") + '</ul></details>' +
          '<button type="button" class="vresp" data-id="' + esc(c.id) + '">Ver respaldo</button></div>' +
          '<span class="add">Agregar al carro</span></div></label>';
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
    [".hero", "#ofertas", ".vuelta", ".prueba", ".como", ".magia"].forEach(function (q) { var e = $(q); if (e) e.hidden = true; });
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
