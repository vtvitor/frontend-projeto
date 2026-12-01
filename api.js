const API = (() => {
  const BASE = window.BUSPASS_API_URL || "https://backend-projeto-tkvz.onrender.com/api";
  const pendingLists = new Map();
  function validId(id) {
    return /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id));
  }
  function requireId(id) {
    if (!validId(id)) throw new Error("ID inválido. Entre novamente com uma conta cadastrada no servidor.");
    return encodeURIComponent(String(id));
  }
  async function chamar(path, opcoes = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), path.startsWith("/auth/") ? 60000 : 30000);
    try {
      const res = await fetch(BASE + path, {
        ...opcoes, signal: controller.signal,
        headers: {"Content-Type": "application/json", ...(opcoes.headers || {})}
      });
      const raw = await res.text();
      let body = null;
      try { body = raw ? JSON.parse(raw) : null; } catch {}
      if (!res.ok) {
        const error = new Error(body?.message || body?.detail || (res.status >= 500
          ? "Erro no servidor. Tente novamente em instantes."
          : "Requisição recusada (HTTP " + res.status + ")."));
        error.status = res.status;
        throw error;
      }
      return body;
    } catch (e) {
      if (e.status) throw e;
      throw new Error(e.name === "AbortError"
        ? "O servidor demorou a responder. Confira se a operação foi concluída antes de tentar novamente."
        : "Não foi possível conectar ao servidor. Confira sua conexão.");
    } finally { clearTimeout(timer); }
  }
  return {
    validId,
    register: dados => chamar("/auth/register", {method:"POST",body:JSON.stringify(dados)}),
    login: dados => chamar("/auth/login", {method:"POST",body:JSON.stringify(dados)}),
    async listarCartoes(id) {
      const key = requireId(id);
      if (pendingLists.has(key)) return pendingLists.get(key);
      const request = chamar("/cartoes?usuarioId=" + key);
      pendingLists.set(key, request);
      try { return await request; } finally { pendingLists.delete(key); }
    },
    criarCartao: dados => { requireId(dados.usuarioId); return chamar("/cartoes", {method:"POST",body:JSON.stringify(dados)}); },
    recarregarCartao: (id, valorCentavos) => chamar("/cartoes/" + requireId(id) + "/recarga", {method:"POST",body:JSON.stringify({valorCentavos})}),
    deletarCartao: id => chamar("/cartoes/" + requireId(id), {method:"DELETE"}),
    async bloquearCartao(id, usuarioId, senha) {
      try { requireId(usuarioId); return await chamar("/cartoes/" + requireId(id) + "/bloquear", {method:"POST",body:JSON.stringify({usuarioId,senha})}); }
      catch (error) { return {sucesso:false,mensagem:error.message}; }
    },
    listarLinhas: () => chamar("/linhas"),
    listarPontos: () => chamar("/pontos")
  };
})();
