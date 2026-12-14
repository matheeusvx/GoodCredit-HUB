import { inspectLoans, readPortfolio } from "../api/_lib/rauzeeClient.ts";

const token = process.env.RAUZEE_API_TOKEN?.trim();
if (!token) {
  console.error("Falta RAUZEE_API_TOKEN no .env.local.");
  process.exit(1);
}

{
  const type = "loan";
  let status;
  let stage = "lista";
  async function read(url, options) {
    stage = /\/\d+$/.test(url.pathname) ? "detalhe" : "lista";
    status = undefined;
    const response = await fetch(url, options);
    status = response.status;
    return response;
  }
  try {
    {
      const summary = await inspectLoans(token,read);
      console.log("Processos",summary);
      if (summary.idsDistintos !== summary.total) {
        console.error("Importação bloqueada. Faltam identificadores únicos de processo.");
        process.exitCode = 1;
        process.exit(1);
      }
      if (summary.situacoes.desconhecida) {
        console.error("Importação bloqueada. Situação desconhecida.");
        process.exit(1);
      }
      if (!summary.total) process.exit(0);
    }
    const rows = await readPortfolio(type, token, read);
    let detail = "sem amostra";
    if (rows.length) {
      const id = rows[0].source_id;
      const response = await read(new URL(
        "https://api.rauzee.com/api/integration/banker/" + type + "s/" + id
      ), { redirect:"error", signal:AbortSignal.timeout(15000),
        headers:{Authorization:"Bearer "+token, Accept:"application/json"} });
      if (!response.ok) throw new Error("Falha REST");
      const {data} = await response.json();
      detail = String(data?.id) === id ? "ID confirmado" : "ID ausente ou divergente";
      if (detail !== "ID confirmado") process.exitCode = 1;
    }
    console.log(type, {
      total:rows.length, detalhe:detail,
      comNome:rows.filter(r=>r.client_name).length,
      comEtapa:rows.filter(r=>r.step_name).length,
      comData:rows.filter(r=>Number.isFinite(Date.parse(r.source_updated_at))).length,
      comTelefoneMapeado:rows.filter(r=>r.phone).length
    });
  } catch (error) {
    const safe = ["ID externo ausente ou inválido","Falha REST","Paginação inválida",
      "Envelope inválido","Paginação ausente","Total alterado","Registro duplicado",
      "Detalhe inválido","Carteira incompleta"];
    console.error(type, stage, status ?? "sem resposta", safe.includes(error.message)
      ? error.message : "Verifique conexão, tempo limite e formato da resposta.");
    process.exitCode = 1;
  }
}
