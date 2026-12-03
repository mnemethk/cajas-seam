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

    var mb = CFG.cajas.filter(function (c) { return c.tamano === "chica"; })[0] || CFG.cajas[0];
    if (mb && $("#boleta")) {
      set("#bnom", mb.nombre); set("#bsup", clp(mb.valor_super)); set("#bmb", clp(mb.precio)); set("#bah", clp(mb.valor_super - mb.precio));
      $("#boleta").hidden = false;
    }
    var mes = CFG.cajas.filter(function (c) { return c.tamano === "grande" && !/^mix/.test(c.id); });
    var am = mes.reduce(function (t, c) { return t + c.valor_super - c.precio; }, 0);
    if (am > 0) { set("#aano", clp(am * 12)); set("#hmes", clp(Math.floor(am / 10000) * 10000)); }
    var hoy = new Date(), dom = 7 - hoy.getDay(); if (dom === 7) dom = 0;
    $("#reloj").innerHTML = dom === 0 ? "<b>Último día</b>" : "Quedan <b>" + (dom === 1 ? "1 día" : dom + " días") + "</b>";
    $("#reloj").hidden = false;

    var GRUPOS = [["chica", "Chicas"], ["grande", "Del mes"]];
    $("#cajas").innerHTML = GRUPOS.map(function (g) {
      var cs = CFG.cajas.filter(function (c) { return (c.tamano || "grande") === g[0]; });
      if (!cs.length) return "";
      return '<div class="grupo"><h3>' + g[1] + '</h3></div>' + cs.map(function (c) {
        var ah = Math.round((1 - c.precio / c.valor_super) * 100), aho = c.valor_super - c.precio;
        return '<label class="caja"><input type="radio" name="caja" value="' + esc(c.id) + '">' +
          '<div class="thumb" style="background-image:url(img/caja-' + foto(c.id) + '.jpg)"><span class="pct">-' + ah + '%</span><span class="np">' + c.productos.length + ' productos</span></div>' +
          '<div class="cb"><h3>' + esc(c.nombre) + '</h3>' +
          '<div class="montos"><div class="aho"><small>Ahorras</small><b>' + clp(aho) + '</b></div><div class="pre"><small>Pagas</small><b>' + clp(c.precio) + '</b><span class="sup">Súper <s>' + clp(c.valor_super) + '</s></span></div></div>' +
          '<div class="anual"><p>Si la compras todos los meses, en un año te ahorras <b>' + clp(aho * 12) + '</b>. Alcanza para pagar cualquiera de estas:</p>' + equivalencias(aho * 12) + '</div>' +
          '<details><summary>Qué trae</summary><ul>' + c.productos.map(function (p) { return "<li><span>" + p[1] + " ×</span>" + esc(p[0]) + "</li>"; }).join("") + '</ul></details>' +
          '<span class="add">Agregar al carro</span></div></label>';
      }).join("");
    }).join("");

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
  // Referencia: mensualidad de colegio $450.000 (rango del sector: $400.000 a $800.000).
  function colegio(anual) {
    var m = Math.round(anual / 450000 * 2) / 2;
    if (m < 1) return "ahórrate media mensualidad del colegio al año";
    return "ahórrate " + (m === 1 ? "1 mensualidad" : String(m).replace(".", ",") + " mensualidades") + " del colegio al año";
  }
  // Referencias (mensuales, Santiago oriente): colegio $450.000, 4 planes de celular de $9.990, internet hogar $19.990.
  // Siempre redondeamos hacia abajo para no prometer más de lo que se ahorra.
  function tiempo(meses) {
    if (meses >= 12) { var a = Math.floor(meses / 12); return a === 1 ? "1 año" : a + " años"; }
    return meses === 1 ? "1 mes" : meses + " meses";
  }
  function equivalencias(anual) {
    var col = Math.floor(anual / 225000) / 2, cel = Math.floor(anual / 39960), net = Math.floor(anual / 19990), l = [];
    if (col >= 0.5) l.push(col === 0.5 ? "Media mensualidad del colegio" : (col === 1 ? "1 mensualidad" : String(col).replace(".", ",") + " mensualidades") + " del colegio");
    if (cel >= 1) l.push(tiempo(cel) + " de los celulares de toda la familia");
    if (net >= 1) l.push(tiempo(net) + " de internet de la casa");
    return '<ul class="eq">' + l.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
  }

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
    [".hero", "#ofertas", ".howband", ".faq", ".magia"].forEach(function (q) { var e = $(q); if (e) e.hidden = true; });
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
