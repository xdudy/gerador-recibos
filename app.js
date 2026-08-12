(function () {
  "use strict";

  const CHAVE_HISTORICO = "recibo.historico.v1";
  const CHAVE_EMITENTE = "recibo.emitente.v1";

  const formatters = {
    valor: new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }),
    dataLonga: new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" }),
  };

  const $ = (id) => document.getElementById(id);
  const itensLista = $("itens-lista");
  let recibos = [];

  /* ============ ITENS ============ */
  function criaItemLinha(item) {
    const linha = document.createElement("div");
    linha.className = "item-linha";

    linha.innerHTML =
      '<input type="text" class="item-desc" placeholder="Descrição do item">' +
      '<input type="text" class="item-qtd" placeholder="Qtd">' +
      '<input type="text" class="item-valor" placeholder="0,00">' +
      '<input type="text" class="item-subtotal" readonly placeholder="R$ 0,00">' +
      '<button type="button" class="btn-remover" title="Remover item">&times;</button>';

    const desc = linha.querySelector(".item-desc");
    const qtd = linha.querySelector(".item-qtd");
    const valor = linha.querySelector(".item-valor");
    const subtotal = linha.querySelector(".item-subtotal");

    if (item) {
      if (item.descricao) desc.value = item.descricao;
      if (item.qtd) qtd.value = formatarQtd(item.qtd);
      if (item.valor) valor.value = formatarValorInput(item.valor);
    }

    [desc, qtd, valor].forEach((el) =>
      el.addEventListener("input", () => {
        atualizaSubtotal(linha);
        atualizarRecibo();
      })
    );

    linha.querySelector(".btn-remover").addEventListener("click", () => {
      linha.remove();
      atualizarRecibo();
    });

    itensLista.appendChild(linha);
    atualizaSubtotal(linha);
  }

  function atualizaSubtotal(linha) {
    const qtd = parseFloat(linha.querySelector(".item-qtd").value.replace(",", ".")) || 0;
    const valor = parseValor(linha.querySelector(".item-valor").value);
    const subtotal = linha.querySelector(".item-subtotal");
    subtotal.value = formatters.valor.format(qtd * valor);
  }

  function parseValor(texto) {
    if (!texto) return 0;
    let limpo = String(texto).replace(/\s/g, "").replace(/R\$\s?/gi, "");
    if (limpo.includes(",")) limpo = limpo.replace(/\./g, "").replace(",", ".");
    const numero = parseFloat(limpo);
    return isNaN(numero) ? 0 : numero;
  }

  function formatarValorInput(valor) {
    return valor.toFixed(2).replace(".", ",");
  }

  function formatarQtd(qtd) {
    return Number.isInteger(qtd) ? String(qtd) : qtd.toFixed(2).replace(".", ",");
  }

  function listaItens() {
    const linhas = [];
    itensLista.querySelectorAll(".item-linha").forEach((linha) => {
      const descricao = linha.querySelector(".item-desc").value.trim();
      const qtd = parseFloat(linha.querySelector(".item-qtd").value.replace(",", ".")) || 0;
      const valor = parseValor(linha.querySelector(".item-valor").value);
      if (!descricao && !qtd && !valor) return;
      linhas.push({ descricao: descricao || "—", qtd, valor });
    });
    return linhas;
  }

  function totalGeral() {
    return listaItens().reduce((soma, item) => soma + item.qtd * item.valor, 0);
  }

  /* ============ COLETA / RENDER ============ */
  function coletarDados() {
    return {
      numero: $("num-recibo").value.trim(),
      data: $("data-recibo").value,
      emitNome: $("emit-nome").value.trim(),
      emitCpf: $("emit-cpf").value.trim(),
      emitEnd: $("emit-end").value.trim(),
      emitTel: $("emit-tel").value.trim(),
      compNome: $("comp-nome").value.trim(),
      compCpf: $("comp-cpf").value.trim(),
      formaPag: $("forma-pagamento").value,
      observacoes: $("observacoes").value.trim(),
      itens: listaItens(),
      total: totalGeral(),
    };
  }

  function temDados(d) {
    return !!(d.compNome || d.emitNome || d.itens.length > 0 || d.total > 0);
  }

  function hoje() {
    const d = new Date();
    return (
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }

  function formatarData(iso) {
    if (!iso) return "";
    const [ano, mes, dia] = iso.split("-");
    return dia + "/" + mes + "/" + ano;
  }

  function extraiCidade(endereco) {
    const partes = String(endereco)
      .split(/[,;]/)
      .map((p) => p.trim())
      .filter(Boolean);
    return partes[partes.length - 1] || "";
  }

  function pagamentoTexto(d) {
    return d.formaPag || "—";
  }

  function renderRecibo(d) {
    const box = $("receiptBox");

    if (!temDados(d)) {
      box.innerHTML = '<p class="empty">Preencha o formulário para gerar o comprovante.</p>';
      return;
    }

    const numero = d.numero || "—";
    const data = d.data ? formatarData(d.data) : "—";
    const total = formatters.valor.format(d.total);
    const extenso = d.total > 0 ? valorPorExtenso(d.total) : "—";

    const itensHtml = d.itens.length
      ? d.itens
          .map(
            (item, i) =>
              "<tr>" +
              "<td>" + (i + 1) + "</td>" +
              "<td>" + escapar(item.descricao) + "</td>" +
              '<td class="num">' + formatarQtd(item.qtd) + "</td>" +
              '<td class="num">' + formatters.valor.format(item.valor) + "</td>" +
              '<td class="num">' + formatters.valor.format(item.qtd * item.valor) + "</td>" +
              "</tr>"
          )
          .join("")
      : '<tr><td colspan="5" class="empty" style="padding:10px 0;">Nenhum item adicionado.</td></tr>';

    const dataLonga = d.data ? formatters.dataLonga.format(new Date(d.data + "T12:00:00")) : "";
    const localData = [d.emitEnd ? extraiCidade(d.emitEnd) : "", dataLonga].filter(Boolean).join(", ");

    box.innerHTML =
      '<div class="receipt">' +
      '<div class="receipt-head">' +
      '<div class="num">Recibo nº ' + escapar(numero) + "</div>" +
      '<div class="receipt-title">Recibo de compras</div>' +
      "</div>" +
      '<div class="receipt-meta"><span>Emitente: ' + (d.emitNome ? escapar(d.emitNome) : "—") + "</span><span>" + escapar(data) + "</span></div>" +
      '<div class="receipt-block receipt-vendedor"><h4>Dados do vendedor</h4>' +
      (d.emitCpf || d.emitTel
        ? "<p><b>CPF/CNPJ:</b> " + (d.emitCpf ? escapar(d.emitCpf) : "—") + (d.emitTel ? ' &nbsp;&nbsp;<b>Telefone:</b> ' + escapar(d.emitTel) : "") + "</p>"
        : "") +
      (d.emitEnd ? "<p><b>Endereço:</b> " + escapar(d.emitEnd) + "</p>" : "") +
      "</div>" +
      '<div class="receipt-value">' + total + "</div>" +
      '<div class="receipt-body">' +
      "<p>Recebi de <b>" + escapar(d.compNome || "—") + "</b>" +
      (d.compCpf ? " (" + escapar(d.compCpf) + ")" : "") +
      " a importância acima, referente à compra abaixo discriminada:</p>" +
      "</div>" +
      '<table class="receipt-table">' +
      "<thead><tr><th>Nº</th><th>Descrição</th><th class=\"num\">Qtd.</th><th class=\"num\">Valor unit.</th><th class=\"num\">Subtotal</th></tr></thead>" +
      "<tbody>" + itensHtml + "</tbody>" +
      '<tfoot><tr class="total"><td colspan="4">TOTAL</td><td>' + total + "</td></tr></tfoot>" +
      "</table>" +
      '<div class="receipt-block"><p><b>Valor por extenso:</b> ' + escapar(extenso) + "</p></div>" +
      '<div class="receipt-block"><h4>Comprador</h4><p>' + escapar(d.compNome || "—") + "</p>" +
      (d.compCpf ? "<p>" + escapar(d.compCpf) + "</p>" : "") +
      "</div>" +
      '<div class="receipt-block"><h4>Condições de pagamento</h4><p>' + escapar(pagamentoTexto(d)) + "</p>" +
      (d.observacoes ? "<p>" + escapar(d.observacoes) + "</p>" : "") +
      "</div>" +
      '<div class="receipt-foot">' +
      (localData ? "<p>" + escapar(localData) + "</p>" : "") +
      '<p style="margin-top:20px;">_____________________________________<br>' +
      escapar(d.emitNome || "—") +
      (d.emitCpf ? " - " + escapar(d.emitCpf) : "") +
      "</p>" +
      "</div>" +
      "</div>";
  }

  function escapar(texto) {
    return String(texto ?? "")
      .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ============ VALOR POR EXTENSO ============ */
  const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
  const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
  const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

  function porExtensoInteiro(n) {
    if (n === 0) return "zero";
    if (n === 100) return "cem";
    if (n < 20) return UNIDADES[n];
    if (n < 100) {
      const dezena = Math.floor(n / 10);
      const resto = n % 10;
      return DEZENAS[dezena] + (resto ? " e " + UNIDADES[resto] : "");
    }
    if (n < 1000) {
      const centena = Math.floor(n / 100);
      const resto = n % 100;
      return CENTENAS[centena] + (resto ? " e " + porExtensoInteiro(resto) : "");
    }
    return String(n);
  }

  function porExtensoMilhar(n) {
    if (n < 1000) return porExtensoInteiro(n);
    const milhares = Math.floor(n / 1000);
    const resto = n % 1000;
    let texto = milhares === 1 ? "mil" : porExtensoInteiro(milhares) + " mil";
    if (resto) texto += " e " + porExtensoInteiro(resto);
    return texto;
  }

  function valorPorExtenso(valor) {
    const reais = Math.floor(valor);
    const centavos = Math.round((valor - reais) * 100);

    let texto = "";
    if (reais === 0) {
      texto = "zero reais";
    } else {
      texto = porExtensoMilhar(reais) + (reais === 1 ? " real" : " reais");
    }

    if (centavos > 0) {
      texto += " e " + porExtensoInteiro(centavos) + (centavos === 1 ? " centavo" : " centavos");
    }

    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  /* ============ EMITENTE (autosave) ============ */
  function salvarEmitente(dados) {
    const dadosEmitente = {
      nome: dados.emitNome,
      cpf: dados.emitCpf,
      end: dados.emitEnd,
      tel: dados.emitTel,
    };
    const haAlgo = Object.values(dadosEmitente).some((v) => v !== "");
    if (!haAlgo) return;
    try {
      localStorage.setItem(CHAVE_EMITENTE, JSON.stringify(dadosEmitente));
    } catch (e) {
      /* armazenamento indisponível */
    }
  }

  function carregarEmitente() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_EMITENTE) || "null");
      if (!salvo) return;
      if (salvo.nome) $("emit-nome").value = salvo.nome;
      if (salvo.cpf) $("emit-cpf").value = salvo.cpf;
      if (salvo.end) $("emit-end").value = salvo.end;
      if (salvo.tel) $("emit-tel").value = salvo.tel;
    } catch (e) {
      /* ignore */
    }
  }

  /* ============ HISTÓRICO ============ */
  function carregarHistorico() {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_HISTORICO) || "[]");
      recibos = Array.isArray(salvo) ? salvo : [];
    } catch (e) {
      recibos = [];
    }
    renderHistorico();
  }

  function persistir() {
    try {
      localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(recibos));
    } catch (e) {
      alert("Não foi possível salvar o histórico (armazenamento cheio ou bloqueado).");
    }
  }

  function descricaoResumo(d) {
    if (d.itens.length) return d.itens[0].descricao;
    return d.observacoes;
  }

  function proximoNumero() {
    let max = 0;
    recibos.forEach((r) => {
      const n = parseInt(r.numero, 10);
      if (!isNaN(n) && n > max) max = n;
    });
    return String(max + 1).padStart(4, "0");
  }

  function atualizarCampoNumero() {
    $("num-recibo").value = proximoNumero();
  }

  function salvarRecibo() {
    const d = coletarDados();
    if (!d.compNome) {
      alert("Informe o nome do comprador para salvar o recibo.");
      return;
    }
    if (d.total <= 0) {
      alert("Adicione pelo menos um item com valor para salvar o recibo.");
      return;
    }
    d.numero = proximoNumero();

    const recibo = Object.assign({}, d, { criadoEm: new Date().toISOString() });
    recibos.unshift(recibo);
    persistir();
    renderHistorico();
    atualizarCampoNumero();
    atualizarRecibo();
  }

  function excluirRecibo(idx, ev) {
    ev.stopPropagation();
    if (!confirm("Excluir este recibo do histórico?")) return;
    recibos.splice(idx, 1);
    persistir();
    renderHistorico();
  }

  function reabrirRecibo(idx) {
    const r = recibos[idx];
    $("num-recibo").value = r.numero || "";
    $("data-recibo").value = r.data || "";
    $("emit-nome").value = r.emitNome || "";
    $("emit-cpf").value = r.emitCpf || "";
    $("emit-end").value = r.emitEnd || "";
    $("emit-tel").value = r.emitTel || "";
    $("comp-nome").value = r.compNome || "";
    $("comp-cpf").value = r.compCpf || "";
    $("forma-pagamento").value = r.formaPag || "";
    $("observacoes").value = r.observacoes || "";

    itensLista.innerHTML = "";
    (r.itens && r.itens.length ? r.itens : [null]).forEach((item) => criaItemLinha(item));
    atualizarRecibo();
    document.getElementById("comprovantePanel").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function formatarDataHora(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return (
      d.toLocaleDateString("pt-BR") +
      " " +
      d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    );
  }

  function renderHistorico() {
    const termo = ($("busca").value || "").toLowerCase();
    const filtrados = recibos.filter((r) => {
      const alvo = [
        r.compNome || "",
        descricaoResumo(r) || "",
        r.numero || "",
        String(r.total || 0).replace(",", "."),
        r.formaPag || "",
        formatarDataHora(r.criadoEm),
      ]
        .join(" ")
        .toLowerCase();
      return alvo.includes(termo);
    });

    const list = $("historicoList");
    $("statTotal").textContent =
      recibos.length + " recibo(s) salvo(s) — total: " + formatters.valor.format(recibos.reduce((s, r) => s + Number(r.total || 0), 0));

    if (filtrados.length === 0) {
      list.innerHTML = '<p class="empty">Nenhum recibo encontrado.</p>';
      return;
    }

    list.innerHTML = filtrados
      .map((r) => {
        const idx = recibos.indexOf(r);
        return (
          '<div class="hist-item" onclick="window.__reabrir(' + idx + ')">' +
          '<div class="hi-main">' +
          '<div class="name">' + escapar(r.compNome || "—") + ' <span class="meta">#' + escapar(r.numero || "") + "</span></div>" +
          '<div class="meta">' + escapar(r.formaPag || "—") + " • " + escapar(formatarDataHora(r.criadoEm)) + "</div>" +
          "</div>" +
          '<div style="display:flex;align-items:center;gap:10px;">' +
          '<div class="hi-val">' + formatters.valor.format(Number(r.total || 0)) + "</div>" +
          '<button class="hi-del" onclick="window.__excluir(' + idx + ', event)">excluir</button>' +
          "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  window.__reabrir = reabrirRecibo;
  window.__excluir = excluirRecibo;

  /* ============ LIMPAR ============ */
  function limpar() {
    ["num-recibo", "data-recibo", "emit-nome", "emit-cpf", "emit-end", "emit-tel", "comp-nome", "comp-cpf", "observacoes"].forEach((id) => ($(id).value = ""));
    $("forma-pagamento").value = "";
    $("data-recibo").value = hoje();
    itensLista.innerHTML = "";
    criaItemLinha();
    atualizarRecibo();
    atualizarCampoNumero();
  }

  /* ============ ATUALIZAR / INICIALIZAÇÃO ============ */
  function atualizarRecibo() {
    const dados = coletarDados();
    renderRecibo(dados);
    salvarEmitente(dados);
  }

  $("btn-imprimir").addEventListener("click", () => window.print());
  $("btn-salvar").addEventListener("click", salvarRecibo);
  $("btn-limpar").addEventListener("click", limpar);
  $("btn-adicionar-item").addEventListener("click", () => {
    criaItemLinha();
    itensLista.lastElementChild.querySelector(".item-desc").focus();
  });
  $("busca").addEventListener("input", renderHistorico);

  ["num-recibo", "data-recibo", "emit-nome", "emit-cpf", "emit-end", "emit-tel", "comp-nome", "comp-cpf", "forma-pagamento", "observacoes"].forEach((id) =>
    $(id).addEventListener("input", atualizarRecibo)
  );

  carregarEmitente();
  if (!$("data-recibo").value) $("data-recibo").value = hoje();
  criaItemLinha();
  atualizarRecibo();
  carregarHistorico();
  atualizarCampoNumero();
})();
