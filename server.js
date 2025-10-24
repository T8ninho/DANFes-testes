const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const PDFDocument = require("pdfkit");
const { parseStringPromise } = require("xml2js");

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });

const fmt = {
  cnpj: (v) => v?.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") || "—",
  cep: (v) => v?.replace(/^(\d{5})(\d{3})$/, "$1-$2") || "—",
  fone: (v) => v?.replace(/^(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3") || "—",
  moeda: (v) => `R$ ${parseFloat(v || 0).toFixed(2).replace(".", ",")}`,
  data: (v) => v?.slice(0, 10).split("-").reverse().join("/") || "—",
  dataHora: (v) => v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)} ${v.slice(11, 19)}` : "—"
};

const gerarPDF = (doc, d) => {
  const m = 20, w = doc.page.width - m * 2;
  let y = 25;

  // Cabeçalho
  doc.rect(m, y, w, 45).stroke();
  doc.fontSize(13).font("Helvetica-Bold").text("DANFSe v1.0 - Documento Auxiliar da NFS-e", m, y + 5, { align: "center" });
  doc.fontSize(8).font("Helvetica").text("Prefeitura Municipal de Cariacica", { align: "center" });
  doc.fontSize(7).text("(27)3354-5872 | isscariacica@cariacica.es.gov.br", { align: "center" });
  
  y += 50;

  // Chave de Acesso
  doc.rect(m, y, w, 30).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("Chave de Acesso da NFS-e", m + 5, y + 3);
  doc.fontSize(9).font("Helvetica").text(d.chave, m + 5, y + 12, { align: "center" });
  doc.fontSize(6).text("Autenticidade pode ser verificada no portal nacional da NFS-e", m + 5, y + 23, { align: "center" });

  y += 33;

  // Dados NFS-e (3 colunas)
  doc.rect(m, y, w, 35).stroke();
  const col = w / 3;
  doc.moveTo(m + col, y).lineTo(m + col, y + 35).stroke();
  doc.moveTo(m + col * 2, y).lineTo(m + col * 2, y + 35).stroke();
  
  doc.fontSize(6).font("Helvetica-Bold");
  doc.text("Número da NFS-e", m + 5, y + 3, { width: col - 10 });
  doc.fontSize(9).font("Helvetica").text(d.nNFSe, m + 5, y + 10, { width: col - 10 });
  doc.fontSize(6).text(`Competência: ${fmt.data(d.comp)}`, m + 5, y + 23, { width: col - 10 });
  
  doc.fontSize(6).font("Helvetica-Bold").text("Data/Hora Emissão NFS-e", m + col + 5, y + 3, { width: col - 10 });
  doc.fontSize(7).font("Helvetica").text(fmt.dataHora(d.dhProc), m + col + 5, y + 12, { width: col - 10 });
  
  doc.fontSize(6).font("Helvetica-Bold").text("Número da DPS", m + col * 2 + 5, y + 3, { width: col - 10 });
  doc.fontSize(9).font("Helvetica").text(d.nDPS, m + col * 2 + 5, y + 10, { width: col - 10 });
  doc.fontSize(6).text(`Série: ${d.serie}`, m + col * 2 + 5, y + 23, { width: col - 10 });

  y += 38;

  // EMITENTE
  doc.rect(m, y, w, 105).stroke();
  doc.fontSize(9).font("Helvetica-Bold").text("EMITENTE DA NFS-e", m + 5, y + 5);
  doc.fontSize(8).text("Prestador do Serviço", m + 5, y + 17);
  doc.fontSize(8).font("Helvetica");
  doc.text(`CNPJ / CPF / NIF`, m + 5, y + 28);
  doc.text(fmt.cnpj(d.emit.CNPJ), m + 80, y + 28);
  doc.text(`Inscrição Municipal`, m + 200, y + 28);
  doc.text(d.emit.IM, m + 300, y + 28);
  doc.text(`Telefone`, m + 370, y + 28);
  doc.text(fmt.fone(d.emit.fone), m + 410, y + 28);
  
  doc.text(`Nome / Nome Empresarial`, m + 5, y + 40);
  doc.text(d.emit.xNome, m + 5, y + 50);
  
  doc.text(`E-mail`, m + 5, y + 62);
  doc.text(d.emit.email, m + 5, y + 72);
  
  doc.text(`Endereço`, m + 5, y + 84);
  doc.text(d.emit.end, m + 40, y + 84);
  doc.text(`Município`, m + 300, y + 84);
  doc.text(d.emit.mun, m + 340, y + 84);
  doc.text(`CEP`, m + 450, y + 84);
  doc.text(fmt.cep(d.emit.cep), m + 470, y + 84);

  y += 115;

  // Regime Tributário
  doc.rect(m, y, w, 25).stroke();
  doc.fontSize(8).font("Helvetica");
  doc.text(`Simples Nacional na Data de Competência`, m + 5, y + 5);
  doc.text(d.emit.optSN, m + 5, y + 15);
  doc.text(`Regime de Apuração Tributária pelo SN`, m + 280, y + 5);
  doc.text(d.emit.regEsp, m + 280, y + 15);

  y += 35;

  // TOMADOR
  doc.rect(m, y, w, 85).stroke();
  doc.fontSize(9).font("Helvetica-Bold").text("TOMADOR DO SERVIÇO", m + 5, y + 5);
  doc.fontSize(8).font("Helvetica");
  doc.text(`CNPJ / CPF / NIF`, m + 5, y + 18);
  doc.text(fmt.cnpj(d.toma.CNPJ), m + 80, y + 18);
  doc.text(`Inscrição Municipal`, m + 200, y + 18);
  doc.text(d.toma.IM, m + 300, y + 18);
  doc.text(`Telefone`, m + 370, y + 18);
  doc.text(d.toma.fone, m + 410, y + 18);
  
  doc.text(`Nome / Nome Empresarial`, m + 5, y + 30);
  doc.text(d.toma.xNome, m + 5, y + 40);
  
  doc.text(`E-mail`, m + 5, y + 52);
  doc.text(d.toma.email, m + 5, y + 62);
  
  doc.text(`Endereço`, m + 5, y + 74);
  doc.text(d.toma.end, m + 40, y + 74);

  y += 95;

  doc.rect(m, y, w, 15).stroke();
  doc.text(`Município`, m + 5, y + 5);
  doc.text(d.toma.mun, m + 40, y + 5);
  doc.text(`CEP`, m + 450, y + 5);
  doc.text(fmt.cep(d.toma.cep), m + 470, y + 5);

  y += 25;

  // SERVIÇO
  doc.rect(m, y, w, 40).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("SERVIÇO PRESTADO", m + 5, y + 3);
  doc.fontSize(6).font("Helvetica");
  doc.text(`Cód. Trib. Nacional: ${d.serv.cTribNac} | Cód. Trib. Municipal: ${d.serv.cTribMun}`, m + 5, y + 12);
  doc.text(`Local: ${d.serv.locPrest} | País: ${d.serv.pais}`, m + 5, y + 21);
  doc.text(`Descrição: ${d.serv.desc}`, m + 5, y + 30, { width: w - 10 });

  y += 43;

  // TRIBUTAÇÃO MUNICIPAL
  doc.rect(m, y, w, 75).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("TRIBUTAÇÃO MUNICIPAL", m + 5, y + 3);
  doc.fontSize(6).font("Helvetica");
  
  const colT = w / 2;
  doc.text(`Trib. ISSQN: ${d.trib.tribISSQN} | País: ${d.trib.pais}`, m + 5, y + 12);
  doc.text(`Resultado: ${d.trib.resultado} | Mun. Incidência: ${d.trib.munInc}`, m + 5, y + 20);
  doc.text(`Reg. Especial: ${d.trib.regEsp} | Imunidade: ${d.trib.imun}`, m + 5, y + 28);
  doc.text(`Suspensão ISSQN: ${d.trib.susp} | Benefício: ${d.trib.benef}`, m + 5, y + 36);
  doc.text(`Valor Serviço: ${fmt.moeda(d.val.vServ)} | Desc: ${fmt.moeda(d.val.vDesc)} | Deduções: ${fmt.moeda(d.val.vDed)}`, m + 5, y + 44);
  doc.text(`BC ISSQN: ${fmt.moeda(d.val.vBC)} | Alíq: ${d.val.aliq} | Retenção: ${d.trib.retISSQN} | ISSQN: ${fmt.moeda(d.val.vISSQN)}`, m + 5, y + 52);

  y += 78;

  // TRIBUTAÇÃO FEDERAL
  doc.rect(m, y, w, 30).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("TRIBUTAÇÃO FEDERAL", m + 5, y + 3);
  doc.fontSize(6).font("Helvetica");
  doc.text(`IRRF: ${fmt.moeda(d.val.vIRRF)} | CP: ${fmt.moeda(d.val.vCP)} | CSLL: ${fmt.moeda(d.val.vCSLL)}`, m + 5, y + 12);
  doc.text(`PIS: ${fmt.moeda(d.val.vPIS)} | COFINS: ${fmt.moeda(d.val.vCOFINS)} | Ret. PIS/COFINS: ${fmt.moeda(d.val.vRetPIS)}`, m + 5, y + 20);

  y += 33;

  // VALOR TOTAL
  doc.rect(m, y, w, 50).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("VALOR TOTAL DA NFS-E", m + 5, y + 3);
  doc.fontSize(6).font("Helvetica");
  
  doc.text(`Valor Serviço: ${fmt.moeda(d.val.vServ)} | Desc. Condicionado: ${fmt.moeda(d.val.vDescCond)} | Desc. Incondicionado: ${fmt.moeda(d.val.vDesc)}`, m + 5, y + 12);
  doc.text(`ISSQN Retido: ${fmt.moeda(d.val.vISSRet)} | IRRF/CP/CSLL Retidos: ${fmt.moeda(d.val.vRetFed)} | PIS/COFINS Retidos: ${fmt.moeda(d.val.vRetPIS)}`, m + 5, y + 20);
  
  doc.fontSize(8).font("Helvetica-Bold");
  doc.text(`VALOR LÍQUIDO DA NFS-e: ${fmt.moeda(d.val.vLiq)}`, m + 5, y + 32);

  y += 53;

  // TOTAIS APROXIMADOS
  doc.rect(m, y, w, 18).stroke();
  doc.fontSize(7).font("Helvetica-Bold").text("TOTAIS APROXIMADOS DOS TRIBUTOS", m + 5, y + 3);
  doc.fontSize(6).font("Helvetica");
  doc.text(`Federais ${d.trib.totFed} | Estaduais ${d.trib.totEst} | Municipais ${d.trib.totMun}`, m + 5, y + 11);

  y += 21;

  // INFORMAÇÕES COMPLEMENTARES
  if (d.infComp) {
    const alturaInf = 40;
    doc.rect(m, y, w, alturaInf).stroke();
    doc.fontSize(7).font("Helvetica-Bold").text("INFORMAÇÕES COMPLEMENTARES", m + 5, y + 3);
    doc.fontSize(6).font("Helvetica").text(d.infComp, m + 5, y + 12, { width: w - 10, lineGap: 1 });
  }
};

app.post("/gerar-nfse", upload.single("xml"), async (req, res) => {
  try {
    const xml = fs.readFileSync(req.file.path, "utf8");
    const json = await parseStringPromise(xml, { explicitArray: false });

    const inf = json.NFSe.infNFSe;
    const dps = inf.DPS.infDPS;
    const prest = dps.prest;
    const toma = dps.toma;
    const serv = dps.serv;

    const data = {
      chave: inf.$.Id.replace("NFS", ""),
      nNFSe: inf.nNFSe,
      comp: dps.dCompet,
      dhProc: inf.dhProc,
      nDPS: dps.nDPS,
      serie: dps.serie,
      emit: {
        CNPJ: inf.emit.CNPJ,
        IM: prest.IM || "—",
        xNome: inf.emit.xNome,
        fone: inf.emit.fone,
        email: inf.emit.email,
        end: `${inf.emit.enderNac.xLgr}, ${inf.emit.enderNac.nro}, ${inf.emit.enderNac.xBairro}`,
        mun: `${inf.xLocEmi} - ${inf.emit.enderNac.UF}`,
        cep: inf.emit.enderNac.CEP,
        optSN: prest.regTrib.opSimpNac === "2" ? "Optante - Microempreendedor Individual (MEI)" : "Optante",
        regEsp: prest.regTrib.regEspTrib === "0" ? "Nenhum" : prest.regTrib.regEspTrib
      },
      toma: {
        CNPJ: toma.CNPJ,
        IM: toma.IM || "—",
        xNome: toma.xNome,
        fone: toma.fone || "—",
        email: toma.email || "—",
        end: `${toma.end.xLgr}, ${toma.end.nro}, ${toma.end.xBairro}`,
        mun: `${toma.end.endNac.cMun.startsWith("3205") ? "Vila Velha" : "—"} - ES`,
        cep: toma.end.endNac.CEP
      },
      serv: {
        cTribNac: `${serv.cServ.cTribNac} - ${inf.xTribNac}`,
        cTribMun: "—",
        locPrest: `${inf.xLocPrestacao} - ES`,
        pais: "—",
        desc: serv.cServ.xDescServ
      },
      trib: {
        tribISSQN: "Operação Tributável",
        pais: "—",
        resultado: "—",
        munInc: `${inf.xLocIncid} - ES`,
        regEsp: "Nenhum",
        imun: "—",
        susp: "Não",
        benef: "—",
        retISSQN: dps.valores.trib.tribMun.tpRetISSQN === "1" ? "Não Retido" : "Retido",
        totFed: "—",
        totEst: "—",
        totMun: "—"
      },
      val: {
        vServ: dps.valores.vServPrest.vServ,
        vDesc: "0.00",
        vDescCond: "0.00",
        vDed: "—",
        vBC: "—",
        aliq: "—",
        vISSQN: "—",
        vISSRet: "—",
        vIRRF: "—",
        vCP: "—",
        vCSLL: "—",
        vPIS: "—",
        vCOFINS: "—",
        vRetPIS: "—",
        vRetFed: "0,00",
        vLiq: inf.valores.vLiq
      },
      infComp: serv.infoCompl?.xInfComp || ""
    };

    const doc = new PDFDocument({ size: "A4", margin: 30 });
    const buffers = [];
    
    doc.on("data", buffers.push.bind(buffers));
    doc.on("end", () => {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment; filename=danfse.pdf");
      res.send(Buffer.concat(buffers));
      fs.unlinkSync(req.file.path);
    });

    gerarPDF(doc, data);
    doc.end();
  } catch (error) {
    console.error("❌ Erro:", error);
    res.status(500).json({ erro: "Falha ao gerar PDF", detalhe: error.message });
  }
});

app.listen(3000, () => console.log("🚀 Servidor rodando na porta 3000"));