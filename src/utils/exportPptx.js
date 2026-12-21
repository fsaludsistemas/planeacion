import PptxGenJS from "pptxgenjs";
import masterPortadaUrl from "../assets/images/slide-master-portada.png";
import masterResumenUrl from "../assets/images/slide-master-resumen.png";
import masterDetalleUrl from "../assets/images/slide-master-detalle.png";
import introRocketUrl from "../assets/images/slide-intro-rocket.png";
import generalRocketUrl from "../assets/images/slide-general-rocket.png";
import ejesStackUrl from "../assets/images/slide-ejes-stack.png";
import escuelasBannersUrl from "../assets/images/slide-escuelas-banners.png";

const FONT_FACE = "Arial";

const COLORS = {
  primary: "980000", // Univalle institutional dark red (2025 template)
  primaryLight: "E06666", // Strategy table header coral-red
  headerSummary: "EA9999", // Summary table header soft rose
  secondary: "1F2937",
  accent: "1976D2",
  bgLight: "FFFFFF",
  cardBg: "F3F3F3", // KPI cards & totals
  white: "FFFFFF",
  textDark: "1F2937",
  textMuted: "595959",
  border: "D1D5DB",
  headerBg: "E06666",
  rowAlt: "F9FAFB",
  totalBg: "F3F3F3",
  // Execution color ranges
  superior: "90EE90",
  alto: "ADD8E6",
  medio: "FFF176",
  bajo: "FA8072",
  sinRegistro: "E5E7EB",
};

const CHART_PALETTE = [
  "980000",
  "E06666",
  "1976D2",
  "2E7D32",
  "ED6C02",
  "6A1B9A",
  "00838F",
  "AD1457",
  "455A64",
  "F9A825",
  "3949AB",
  "558B2F",
  "D84315",
  "0277BD",
];

const toText = (value) => String(value ?? "").trim() || "No disponible";

const truncateStrategyTitle = (value) => {
  const text = toText(value);
  const match = text.match(/^([\s\S]*?)(?:\r?\n|\.(?!\d)|$)/);
  const result = match ? match[1].trim() : text;
  return result || text;
};

const normalize = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const stripAccents = (value) =>
  normalize(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const parseSheetNumber = (value) => {
  if (value === "Sin registro") return "Sin registro";
  const text = String(value ?? "").trim();
  if (!text) return null;
  const normalized = text.replace("%", "").replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const getSafeNumber = (val) => {
  const parsed = parseSheetNumber(val);
  return typeof parsed === "number" ? parsed : 0;
};

const hasYearValue = (value) => {
  if (value === null || value === undefined) return false;
  const text = String(value).trim();
  return text !== "" && text.toLowerCase() !== "sin registro";
};

const formatNumber = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return Number.isInteger(num)
    ? num.toLocaleString("es-CO")
    : num.toLocaleString("es-CO", { maximumFractionDigits: 2 });
};

const formatExecutionPercent = (plannedValue, executedValue) => {
  const planned = parseSheetNumber(plannedValue);
  const executed = parseSheetNumber(executedValue);
  if (planned === null || executed === null || planned === 0) {
    return "Sin registro";
  }
  let percent = (executed / planned) * 100;
  percent = Math.min(100, Math.max(0, percent));
  return `${percent.toFixed(1).replace(".", ",")}%`;
};

const getExecutionPercentNum = (plannedValue, executedValue) => {
  const str = formatExecutionPercent(plannedValue, executedValue);
  const parsed = parseSheetNumber(str);
  return typeof parsed === "number" ? parsed : 0;
};

const getColorCategory = (value) => {
  const number = parseSheetNumber(value);
  if (number === null || value === "Sin registro" || number < 1) {
    return "sinRegistro";
  }
  if (number > 90) return "superior";
  if (number >= 50) return "alto";
  if (number >= 30) return "medio";
  return "bajo";
};

const getColorForPercent = (percentStr) => {
  const cat = getColorCategory(percentStr);
  return COLORS[cat] || COLORS.sinRegistro;
};

/**
 * Loads a bundled image asset URL as a base64 data URL for PptxGenJS slide masters.
 */
const loadImageAsDataUrl = async (assetUrl) => {
  try {
    const response = await fetch(assetUrl);
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result || null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
};

const addSlideHeader = (slide, title, subtitle, pageNum) => {
  // Title positioned to the right of the top-left Univalle Facultad de Salud logo
  slide.addText(title, {
    x: 1.85,
    y: 0.25,
    w: 10.95,
    h: subtitle ? 0.58 : 0.85,
    fontSize: subtitle ? 18 : 15,
    bold: true,
    color: COLORS.secondary,
    fontFace: FONT_FACE,
    valign: "top",
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 1.85,
      y: 0.85,
      w: 10.95,
      h: 0.28,
      fontSize: 10,
      color: COLORS.textMuted,
      fontFace: FONT_FACE,
    });
    slide.addShape("line", {
      x: 0.5,
      y: 1.2,
      w: 12.333,
      h: 0,
      line: { color: COLORS.border, width: 0.75 },
    });
  }

  if (pageNum) {
    slide.addText(`Página ${pageNum}`, {
      x: 11.3,
      y: 7.12,
      w: 1.5,
      h: 0.25,
      fontSize: 9,
      color: COLORS.textMuted,
      align: "right",
      fontFace: FONT_FACE,
    });
  }
};

/**
 * Builds the complete consolidated dataset from raw sheets, ignoring UI filters.
 */
const buildConsolidatedData = ({
  indicators,
  ejesCatalog,
  convergentes,
  dependencias,
  metas,
  avances,
  selectedYear,
}) => {
  const ejeById = new Map(
    ejesCatalog.map((item) => [String(item.id).trim(), item]),
  );
  const convergenteById = new Map(
    convergentes.map((item) => [String(item.id).trim(), item]),
  );
  const dependenciaById = new Map(
    dependencias.map((item) => [String(item.id).trim(), item]),
  );
  const metaByIndicatorId = new Map(
    metas.map((item) => [String(item.id_indicador_producto), item]),
  );
  const avanceByIndicatorId = new Map(
    avances.map((item) => [String(item.id_indicador), item]),
  );

  const activeRecords = [];
  indicators.forEach((indicator) => {
    const meta = metaByIndicatorId.get(String(indicator.id));
    const avance = avanceByIndicatorId.get(String(indicator.id));
    const metaValue = meta ? meta[`meta_${selectedYear}`] : null;
    const avanceValue = avance ? avance[`avance_${selectedYear}`] : null;
    if (!hasYearValue(metaValue) && !hasYearValue(avanceValue)) return;

    const depId = String(indicator.id_dependencia || "").trim();
    const dep = dependenciaById.get(depId);
    const depTipo = normalize(dep?.tipo) === "oficina" ? "oficina" : "escuela";
    const depNombre = dep?.nombre || `Dependencia ${depId || "N/A"}`;

    const rawEje = String(indicator.eje ?? "").trim();
    const ejeId = rawEje || "sin_eje";
    const ejeNombre =
      ejeId === "sin_eje"
        ? "Sin eje"
        : ejeById.get(ejeId)?.nombre || `Eje ${ejeId}`;

    const rawConvId = String(indicator.id_estrategia_convergente || "").trim();
    const convId = rawConvId || "sin_estrategia";
    const convObj = convergenteById.get(rawConvId);
    const convNombre =
      convId === "sin_estrategia"
        ? "Sin estrategia convergente"
        : convObj?.titulo || convObj?.nombre || `Estrategia ${convId}`;

    activeRecords.push({
      indicator,
      metaValue,
      avanceValue,
      planned: getSafeNumber(metaValue),
      executed: getSafeNumber(avanceValue),
      depId,
      depTipo,
      depNombre,
      ejeId,
      ejeNombre,
      convId,
      convNombre,
    });
  });

  // 1. Dependencias aggregation (Oficinas & Escuelas)
  const buildDependencyStats = (tipo) => {
    const map = new Map();
    activeRecords
      .filter((r) => r.depTipo === tipo && r.depId)
      .forEach((r) => {
        const current = map.get(r.depId) || {
          id: r.depId,
          nombre: r.depNombre,
          rawCount: 0,
          planned: 0,
          executed: 0,
        };
        current.rawCount += 1;
        current.planned += r.planned;
        current.executed += r.executed;
        map.set(r.depId, current);
      });

    const list = [...map.values()]
      .map((item) => {
        const execPercentStr = formatExecutionPercent(
          item.planned,
          item.executed,
        );
        const execPercentNum = getExecutionPercentNum(
          item.planned,
          item.executed,
        );
        return {
          ...item,
          execPercentStr,
          execPercentNum,
        };
      })
      .sort((a, b) => a.nombre.localeCompare(b.nombre));

    const totalCount = list.reduce((acc, i) => acc + i.rawCount, 0);
    const totalPlanned = list.reduce((acc, i) => acc + i.planned, 0);
    const totalExecuted = list.reduce((acc, i) => acc + i.executed, 0);
    const totalPercentStr = formatExecutionPercent(totalPlanned, totalExecuted);
    const totalPercentNum = getExecutionPercentNum(totalPlanned, totalExecuted);

    return {
      list,
      totals: {
        numIndicadores: totalCount,
        planned: totalPlanned,
        executed: totalExecuted,
        execPercentStr: totalPercentStr,
        execPercentNum: totalPercentNum,
      },
    };
  };

  const oficinasStats = buildDependencyStats("oficina");
  const escuelasStats = buildDependencyStats("escuela");

  const globalDepTotals = {
    numIndicadores:
      oficinasStats.totals.numIndicadores + escuelasStats.totals.numIndicadores,
    planned: oficinasStats.totals.planned + escuelasStats.totals.planned,
    executed: oficinasStats.totals.executed + escuelasStats.totals.executed,
  };
  globalDepTotals.execPercentStr = formatExecutionPercent(
    globalDepTotals.planned,
    globalDepTotals.executed,
  );
  globalDepTotals.execPercentNum = getExecutionPercentNum(
    globalDepTotals.planned,
    globalDepTotals.executed,
  );

  // 2. Ejes aggregation
  const ejesMap = new Map();
  activeRecords.forEach((r) => {
    const group = ejesMap.get(r.ejeId) || {
      ejeId: r.ejeId,
      ejeNombre: r.ejeNombre,
      indicatorsMap: new Map(),
      rawCount: 0,
    };
    group.rawCount += 1;
    const normName = normalize(r.indicator.nombre);
    const ind = group.indicatorsMap.get(normName) || {
      planned: 0,
      executed: 0,
    };
    ind.planned += r.planned;
    ind.executed += r.executed;
    group.indicatorsMap.set(normName, ind);
    ejesMap.set(r.ejeId, group);
  });

  const ejesStats = [...ejesMap.values()]
    .map((g) => {
      let planned = 0;
      let executed = 0;
      g.indicatorsMap.forEach((ind) => {
        planned += ind.planned;
        executed += ind.executed;
      });
      const execPercentStr = formatExecutionPercent(planned, executed);
      const execPercentNum = getExecutionPercentNum(planned, executed);
      return {
        ejeId: g.ejeId,
        ejeNombre: g.ejeNombre,
        numIndicadores: g.indicatorsMap.size,
        rawCount: g.rawCount,
        planned,
        executed,
        execPercentStr,
        execPercentNum,
      };
    })
    .sort((a, b) => {
      if (a.ejeId === "sin_eje") return 1;
      if (b.ejeId === "sin_eje") return -1;
      return Number(a.ejeId) - Number(b.ejeId);
    });

  // 3. Color range table
  const indicatorColorCounts = {
    superior: 0,
    alto: 0,
    medio: 0,
    bajo: 0,
    sinRegistro: 0,
  };
  ejesMap.forEach((g) => {
    g.indicatorsMap.forEach((ind) => {
      const pct = formatExecutionPercent(ind.planned, ind.executed);
      const cat = getColorCategory(pct);
      indicatorColorCounts[cat] += 1;
    });
  });

  // 4. Detailed hierarchy: Eje -> Estrategia Convergente -> Dependencia -> Indicadores
  const detailTreeMap = new Map();
  activeRecords.forEach((r) => {
    let ejeNode = detailTreeMap.get(r.ejeId);
    if (!ejeNode) {
      ejeNode = {
        ejeId: r.ejeId,
        ejeNombre: r.ejeNombre,
        estrategias: new Map(),
      };
      detailTreeMap.set(r.ejeId, ejeNode);
    }

    let estNode = ejeNode.estrategias.get(r.convId);
    if (!estNode) {
      estNode = {
        convId: r.convId,
        convNombre: r.convNombre,
        dependencias: new Map(),
        planned: 0,
        executed: 0,
      };
      ejeNode.estrategias.set(r.convId, estNode);
    }
    estNode.planned += r.planned;
    estNode.executed += r.executed;

    const depKey = r.depId || r.depNombre;
    let depNode = estNode.dependencias.get(depKey);
    if (!depNode) {
      depNode = {
        depNombre: r.depNombre,
        indicadores: new Map(),
        planned: 0,
        executed: 0,
      };
      estNode.dependencias.set(depKey, depNode);
    }
    depNode.planned += r.planned;
    depNode.executed += r.executed;

    const normInd = normalize(r.indicator.nombre);
    let indNode = depNode.indicadores.get(normInd);
    if (!indNode) {
      indNode = {
        nombre: toText(r.indicator.nombre),
        planned: 0,
        executed: 0,
      };
      depNode.indicadores.set(normInd, indNode);
    }
    indNode.planned += r.planned;
    indNode.executed += r.executed;
  });

  const detailTree = [...detailTreeMap.values()]
    .sort((a, b) => {
      if (a.ejeId === "sin_eje") return 1;
      if (b.ejeId === "sin_eje") return -1;
      return Number(a.ejeId) - Number(b.ejeId);
    })
    .map((ejeNode) => ({
      ejeId: ejeNode.ejeId,
      ejeNombre: ejeNode.ejeNombre,
      estrategias: [...ejeNode.estrategias.values()]
        .sort((a, b) => {
          if (a.convId === "sin_estrategia") return 1;
          if (b.convId === "sin_estrategia") return -1;
          return Number(a.convId) - Number(b.convId);
        })
        .map((est) => ({
          convId: est.convId,
          convNombre: est.convNombre,
          planned: est.planned,
          executed: est.executed,
          execPercentStr: formatExecutionPercent(est.planned, est.executed),
          dependencias: [...est.dependencias.values()]
            .sort((a, b) => a.depNombre.localeCompare(b.depNombre))
            .map((dep) => ({
              depNombre: dep.depNombre,
              planned: dep.planned,
              executed: dep.executed,
              execPercentStr: formatExecutionPercent(dep.planned, dep.executed),
              indicadores: [...dep.indicadores.values()].map((ind) => ({
                ...ind,
                execPercentStr: formatExecutionPercent(
                  ind.planned,
                  ind.executed,
                ),
              })),
            })),
        })),
    }));

  return {
    oficinasStats,
    escuelasStats,
    globalDepTotals,
    ejesStats,
    indicatorColorCounts,
    detailTree,
  };
};

export const exportConsolidatedToPptx = async ({
  indicators,
  ejesCatalog,
  convergentes,
  dependencias,
  metas,
  avances,
  selectedYear,
  download = true,
}) => {
  const [
    portadaBg,
    resumenBg,
    detalleBg,
    introRocketImg,
    generalRocketImg,
    ejesStackImg,
    escuelasBannersImg,
  ] = await Promise.all([
    loadImageAsDataUrl(masterPortadaUrl),
    loadImageAsDataUrl(masterResumenUrl),
    loadImageAsDataUrl(masterDetalleUrl),
    loadImageAsDataUrl(introRocketUrl),
    loadImageAsDataUrl(generalRocketUrl),
    loadImageAsDataUrl(ejesStackUrl),
    loadImageAsDataUrl(escuelasBannersUrl),
  ]);

  const {
    oficinasStats,
    escuelasStats,
    globalDepTotals,
    ejesStats,
    detailTree,
  } = buildConsolidatedData({
    indicators,
    ejesCatalog,
    convergentes,
    dependencias,
    metas,
    avances,
    selectedYear,
  });

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Oficina de Planeación - Facultad de Salud";
  pptx.title = `Cumplimiento Metas - Matriz de Direccionamiento Estratégico ${selectedYear}`;

  pptx.defineSlideMaster({
    title: "MASTER_PORTADA",
    background: portadaBg ? { data: portadaBg } : { color: COLORS.bgLight },
  });
  pptx.defineSlideMaster({
    title: "MASTER_RESUMEN",
    background: resumenBg ? { data: resumenBg } : { color: COLORS.bgLight },
  });
  pptx.defineSlideMaster({
    title: "MASTER_DETALLE",
    background: detalleBg ? { data: detalleBg } : { color: COLORS.bgLight },
  });

  let pageCounter = 0;
  const nextPage = () => {
    pageCounter += 1;
    return pageCounter;
  };

  // =========================================================================
  // 1. PORTADA (Slide 1 de la plantilla 2025)
  // =========================================================================
  const cover = pptx.addSlide({ masterName: "MASTER_PORTADA" });
  cover.addText(
    [
      {
        text: "Cumplimiento Metas - Matriz de Direccionamiento Estratégico",
        options: { fontSize: 30, bold: true, color: COLORS.secondary, breakLine: true },
      },
      {
        text: "Facultad de Salud",
        options: { fontSize: 28, bold: true, color: COLORS.primary, breakLine: true },
      },
      {
        text: `${selectedYear}`,
        options: { fontSize: 28, bold: true, color: COLORS.secondary },
      },
    ],
    {
      x: 3.24,
      y: 3.1,
      w: 8.51,
      h: 2.5,
      fontFace: FONT_FACE,
      align: "center",
      valign: "top",
    },
  );
  cover.addText(
    "Informe elaborado por la oficina de planeación facultad de salud",
    {
      x: 3.24,
      y: 6.2,
      w: 8.51,
      h: 0.6,
      fontSize: 15,
      color: COLORS.textMuted,
      fontFace: FONT_FACE,
    },
  );

  // =========================================================================
  // 2. INTRODUCCIÓN VISUAL (Slide 2 de la plantilla 2025)
  // =========================================================================
  const introSlide = pptx.addSlide({ masterName: "MASTER_PORTADA" });
  introSlide.background = { color: COLORS.white };
  introSlide.addText(
    `Cumplimiento Metas - Matriz de Direccionamiento Estratégico\nFacultad de Salud\n${selectedYear}`,
    {
      x: 0.74,
      y: 0.14,
      w: 11.86,
      h: 1.36,
      fontSize: 26,
      bold: true,
      color: COLORS.secondary,
      fontFace: FONT_FACE,
      align: "center",
      valign: "middle",
    },
  );
  if (introRocketImg) {
    introSlide.addImage({
      data: introRocketImg,
      x: 2.59,
      y: 1.62,
      w: 8.16,
      h: 5.8,
    });
  }
  nextPage();

  // =========================================================================
  // 3. CUMPLIMIENTO GENERAL DE LA FACULTAD DE SALUD (Slide 3 de 2025)
  // =========================================================================
  const generalSlide = pptx.addSlide({ masterName: "MASTER_PORTADA" });
  generalSlide.background = { color: COLORS.white };
  generalSlide.addText("Cumplimiento General de la Facultad de Salud", {
    x: 0.75,
    y: 0.22,
    w: 11.86,
    h: 0.62,
    fontSize: 28,
    bold: true,
    color: COLORS.secondary,
    fontFace: FONT_FACE,
  });
  if (generalRocketImg) {
    generalSlide.addImage({
      data: generalRocketImg,
      x: 4.18,
      y: 1.37,
      w: 9.15,
      h: 6.13,
    });
  }
  generalSlide.addText("Número de indicadores ejecutados", {
    x: 0.83,
    y: 1.83,
    w: 3.11,
    h: 0.73,
    fontSize: 14,
    color: COLORS.textDark,
    fontFace: FONT_FACE,
  });
  generalSlide.addTable(
    [
      [
        {
          text: String(globalDepTotals.numIndicadores),
          options: {
            fontSize: 32,
            bold: true,
            color: COLORS.primary,
            align: "center",
            valign: "middle",
            fill: { color: COLORS.cardBg },
          },
        },
      ],
    ],
    {
      x: 0.83,
      y: 2.56,
      w: 3.11,
      h: 0.88,
      fontFace: FONT_FACE,
      border: { pt: 0.75, color: COLORS.border },
    },
  );
  generalSlide.addText("Porcentaje de cumplimiento", {
    x: 3.35,
    y: 4.14,
    w: 3.52,
    h: 0.73,
    fontSize: 14,
    color: COLORS.textDark,
    fontFace: FONT_FACE,
  });
  generalSlide.addTable(
    [
      [
        {
          text: globalDepTotals.execPercentStr,
          options: {
            fontSize: 32,
            bold: true,
            color: COLORS.primary,
            align: "center",
            valign: "middle",
            fill: { color: COLORS.cardBg },
          },
        },
      ],
    ],
    {
      x: 3.35,
      y: 4.87,
      w: 3.52,
      h: 0.88,
      fontFace: FONT_FACE,
      border: { pt: 0.75, color: COLORS.border },
    },
  );
  nextPage();

  // =========================================================================
  // 4. CUMPLIMIENTO POR EJES ESTRATÉGICOS (Slide 4 modificada por el usuario)
  // =========================================================================
  const ejesOverviewSlide = pptx.addSlide({ masterName: "MASTER_PORTADA" });
  ejesOverviewSlide.background = { color: COLORS.white };
  ejesOverviewSlide.addText("Cumplimiento por Ejes Estratégicos", {
    x: 0.75,
    y: 0.22,
    w: 11.86,
    h: 0.62,
    fontSize: 28,
    bold: true,
    color: COLORS.secondary,
    fontFace: FONT_FACE,
  });
  if (ejesStackImg) {
    ejesOverviewSlide.addImage({
      data: ejesStackImg,
      x: 4.28,
      y: 1.42,
      w: 4.78,
      h: 4.66,
    });
  }

  const ejeLayoutSlots = [
    // Eje 1 (bottom-right)
    { tx: 9.15, ty: 5.08, tw: 2.57, th: 0.73, bx: 9.15, by: 5.81, bw: 2.57, bh: 0.58 },
    // Eje 2 (bottom-left)
    { tx: 1.70, ty: 4.32, tw: 2.57, th: 0.73, bx: 1.70, by: 5.05, bw: 2.57, bh: 0.58 },
    // Eje 3 (mid-right)
    { tx: 9.15, ty: 3.58, tw: 2.57, th: 0.73, bx: 9.15, by: 4.32, bw: 2.57, bh: 0.58 },
    // Eje 4 (top-left)
    { tx: 1.70, ty: 2.45, tw: 2.57, th: 0.73, bx: 1.70, by: 3.18, bw: 2.57, bh: 0.58 },
    // Eje 5 (top-right)
    { tx: 9.15, ty: 1.38, tw: 2.57, th: 1.22, bx: 9.15, by: 2.60, bw: 2.57, bh: 0.58 },
  ];

  ejeLayoutSlots.forEach((slot, idx) => {
    const eje = ejesStats[idx];
    if (!eje) return;
    ejesOverviewSlide.addText(eje.ejeNombre, {
      x: slot.tx,
      y: slot.ty,
      w: slot.tw,
      h: slot.th,
      fontSize: 11,
      bold: true,
      color: COLORS.textDark,
      fontFace: FONT_FACE,
      valign: "bottom",
    });
    ejesOverviewSlide.addTable(
      [
        [
          {
            text: String(eje.numIndicadores),
            options: {
              fontSize: 13,
              bold: true,
              color: COLORS.textDark,
              align: "center",
              valign: "middle",
              fill: { color: COLORS.white },
            },
          },
          {
            text: eje.execPercentStr,
            options: {
              fontSize: 13,
              bold: true,
              color: COLORS.primary,
              align: "center",
              valign: "middle",
              fill: { color: COLORS.white },
            },
          },
        ],
      ],
      {
        x: slot.bx,
        y: slot.by,
        w: slot.bw,
        h: slot.bh,
        fontFace: FONT_FACE,
        border: { pt: 0.75, color: COLORS.border },
      },
    );
  });
  nextPage();

  // =========================================================================
  // 5. CUMPLIMIENTO POR ESCUELAS DE LA FACULTAD DE SALUD (Slide 5 de 2025)
  // =========================================================================
  const escuelasBannerSlide = pptx.addSlide({ masterName: "MASTER_PORTADA" });
  escuelasBannerSlide.background = { color: COLORS.white };
  escuelasBannerSlide.addText("Cumplimiento por Escuelas de la Facultad de Salud", {
    x: 0.75,
    y: 0.22,
    w: 11.86,
    h: 0.62,
    fontSize: 28,
    bold: true,
    color: COLORS.secondary,
    fontFace: FONT_FACE,
  });
  if (escuelasBannersImg) {
    escuelasBannerSlide.addImage({
      data: escuelasBannersImg,
      x: 0.63,
      y: 1.47,
      w: 12.09,
      h: 4.64,
    });
  }

  const schoolBannerSlots = [
    { key: "bacteriolog", x: 0.89, y: 2.96 },
    { key: "ciencias b", x: 2.55, y: 3.15 },
    { key: "enfermer", x: 4.22, y: 2.97 },
    { key: "medicina", x: 5.94, y: 3.15 },
    { key: "odontolog", x: 7.65, y: 2.91 },
    { key: "rehabilitac", x: 9.37, y: 3.15 },
    { key: "salud p", x: 11.09, y: 2.91 },
  ];

  schoolBannerSlots.forEach((slot) => {
    const match = escuelasStats.list.find((item) =>
      stripAccents(item.nombre).includes(slot.key),
    );
    if (!match) return;
    escuelasBannerSlide.addTable(
      [
        [
          {
            text: String(match.rawCount),
            options: {
              fontSize: 11,
              bold: true,
              color: COLORS.white,
              align: "center",
              valign: "middle",
            },
          },
          {
            text: match.execPercentStr,
            options: {
              fontSize: 11,
              bold: true,
              color: COLORS.white,
              align: "center",
              valign: "middle",
            },
          },
        ],
      ],
      {
        x: slot.x,
        y: slot.y,
        w: 1.28,
        h: 0.5,
        fontFace: FONT_FACE,
        border: { pt: 1, color: COLORS.white },
      },
    );
  });
  nextPage();

  // =========================================================================
  // 6. INDICADORES Y PORCENTAJE DE EJECUCIÓN POR ESCUELAS (Slide 6 de 2025)
  // =========================================================================
  const escuelasDetailSlide = pptx.addSlide({ masterName: "MASTER_RESUMEN" });
  addSlideHeader(
    escuelasDetailSlide,
    "Indicadores y porcentaje de ejecución por escuelas",
    "",
    nextPage(),
  );

  const escRows = [
    [
      {
        text: "DEPENDENCIA",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary } },
      },
      {
        text: "NÚMERO DE INDICADORES",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary }, align: "center" },
      },
      {
        text: "PORCENTAJE DE EJECUCIÓN",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary }, align: "center" },
      },
    ],
    ...escuelasStats.list.map((item, idx) => {
      const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
      return [
        { text: item.nombre, options: { fill: { color: bg } } },
        { text: String(item.rawCount), options: { fill: { color: bg }, align: "center" } },
        {
          text: item.execPercentStr,
          options: {
            bold: true,
            fill: { color: getColorForPercent(item.execPercentStr) },
            align: "center",
          },
        },
      ];
    }),
    [
      { text: "Total", options: { bold: true, fill: { color: COLORS.totalBg } } },
      { text: String(escuelasStats.totals.numIndicadores), options: { bold: true, fill: { color: COLORS.totalBg }, align: "center" } },
      {
        text: escuelasStats.totals.execPercentStr,
        options: {
          bold: true,
          fill: { color: getColorForPercent(escuelasStats.totals.execPercentStr) },
          align: "center",
        },
      },
    ],
  ];

  escuelasDetailSlide.addTable(escRows, {
    x: 0.5,
    y: 1.45,
    w: 5.75,
    colW: [2.75, 1.45, 1.55],
    fontSize: 10,
    fontFace: FONT_FACE,
    color: COLORS.textDark,
    border: { pt: 0.5, color: COLORS.border },
    valign: "middle",
    rowH: 0.38,
  });

  if (escuelasStats.list.length > 0) {
    escuelasDetailSlide.addChart(
      pptx.ChartType.bar,
      [
        {
          name: "Indicadores",
          labels: escuelasStats.list.map((i) =>
            i.nombre.length > 22 ? `${i.nombre.slice(0, 20)}...` : i.nombre,
          ),
          values: escuelasStats.list.map((i) => i.rawCount),
        },
      ],
      {
        x: 6.45,
        y: 1.45,
        w: 6.4,
        h: 5.1,
        barDir: "col",
        showTitle: false,
        showLegend: false,
        showValue: true,
        dataLabelColor: COLORS.textDark,
        dataLabelFontSize: 9,
        chartColors: ["3B82F6"],
        catAxisLabelFontSize: 8.5,
        valAxisLabelFontSize: 8.5,
      },
    );
  }

  // =========================================================================
  // 7. INDICADORES Y PORCENTAJE DE EJECUCIÓN POR OFICINAS (Slide 7 de 2025)
  // =========================================================================
  const oficinasDetailSlide = pptx.addSlide({ masterName: "MASTER_RESUMEN" });
  addSlideHeader(
    oficinasDetailSlide,
    "Indicadores y porcentaje de ejecución por oficinas",
    "",
    nextPage(),
  );

  if (oficinasStats.list.length > 0) {
    oficinasDetailSlide.addChart(
      pptx.ChartType.pie,
      [
        {
          name: "Indicadores",
          labels: oficinasStats.list.map((i) => i.nombre),
          values: oficinasStats.list.map((i) => i.rawCount),
        },
      ],
      {
        x: 0.7,
        y: 1.55,
        w: 5.9,
        h: 4.85,
        showTitle: false,
        showLegend: true,
        legendPos: "b",
        legendFontSize: 8,
        showValue: true,
        dataLabelColor: COLORS.textDark,
        dataLabelFontSize: 9,
        chartColors: CHART_PALETTE.slice(0, oficinasStats.list.length),
      },
    );
  }

  const ofiRows = [
    [
      {
        text: "DEPENDENCIA",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary } },
      },
      {
        text: "# INDICADORES",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary }, align: "center" },
      },
      {
        text: "% EJECUCIÓN",
        options: { bold: true, color: COLORS.textDark, fill: { color: COLORS.headerSummary }, align: "center" },
      },
    ],
    ...oficinasStats.list.map((item, idx) => {
      const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
      return [
        { text: item.nombre, options: { fill: { color: bg } } },
        { text: String(item.rawCount), options: { fill: { color: bg }, align: "center" } },
        {
          text: item.execPercentStr,
          options: {
            bold: true,
            fill: { color: getColorForPercent(item.execPercentStr) },
            align: "center",
          },
        },
      ];
    }),
    [
      { text: "Total", options: { bold: true, fill: { color: COLORS.totalBg } } },
      { text: String(oficinasStats.totals.numIndicadores), options: { bold: true, fill: { color: COLORS.totalBg }, align: "center" } },
      {
        text: oficinasStats.totals.execPercentStr,
        options: {
          bold: true,
          fill: { color: getColorForPercent(oficinasStats.totals.execPercentStr) },
          align: "center",
        },
      },
    ],
  ];

  oficinasDetailSlide.addTable(ofiRows, {
    x: 7.05,
    y: 1.28,
    w: 5.85,
    colW: [3.25, 1.25, 1.35],
    fontSize: 8.5,
    fontFace: FONT_FACE,
    color: COLORS.textDark,
    border: { pt: 0.5, color: COLORS.border },
    valign: "middle",
    rowH: 0.28,
  });

  // =========================================================================
  // 8. EJES MDE (Slide 8 de 2025 — espaciado uniforme sin saltos extra)
  // =========================================================================
  const ejesIndexSlide = pptx.addSlide({ masterName: "MASTER_RESUMEN" });
  addSlideHeader(
    ejesIndexSlide,
    "Información de cumplimiento por ejes estratégicos",
    "",
    nextPage(),
  );

  ejesIndexSlide.addText(`EJES MDE ${selectedYear}`, {
    x: 0.65,
    y: 1.15,
    w: 11.8,
    h: 0.55,
    fontSize: 22,
    bold: true,
    color: COLORS.secondary,
    fontFace: FONT_FACE,
  });

  if (ejesStats.length > 0) {
    ejesIndexSlide.addText(
      ejesStats.map((eje) => eje.ejeNombre).join("\n"),
      {
        x: 0.65,
        y: 1.85,
        w: 12.0,
        h: 4.8,
        fontSize: 17,
        bold: true,
        color: COLORS.primary,
        fontFace: FONT_FACE,
        valign: "top",
      },
    );
  }

  // =========================================================================
  // 9. DETALLE POR EJE (Separador) -> ESTRATEGIA (Sin subtítulo) -> TABLA
  // =========================================================================
  const MAX_IND_ROWS_PER_TABLE = 11;
  const ROW_H = 0.36;
  const SLIDE_MAX_Y = 6.85;

  detailTree.forEach((ejeNode) => {
    const ejeSeparator = pptx.addSlide({ masterName: "MASTER_PORTADA" });
    ejeSeparator.addText(ejeNode.ejeNombre, {
      x: 3.24,
      y: 3.11,
      w: 8.51,
      h: 2.37,
      fontSize: 30,
      bold: true,
      color: COLORS.secondary,
      fontFace: FONT_FACE,
      valign: "top",
    });
    ejeSeparator.addText(`Página ${nextPage()}`, {
      x: 11.3,
      y: 7.12,
      w: 1.5,
      h: 0.25,
      fontSize: 9,
      color: COLORS.textMuted,
      align: "right",
      fontFace: FONT_FACE,
    });

    // Strategy slides inside this Eje (2025 Master 3 layout, NO subtitle)
    ejeNode.estrategias.forEach((estNode) => {
      let currentSlide = null;
      let currentY = 1.28;

      const startStrategySlide = (partLabel = "") => {
        const shortConvTitle = truncateStrategyTitle(estNode.convNombre);
        currentSlide = pptx.addSlide({ masterName: "MASTER_DETALLE" });
        addSlideHeader(
          currentSlide,
          `${shortConvTitle}${partLabel}`,
          "",
          nextPage(),
        );
        currentY = 1.28;
      };

      startStrategySlide();

      estNode.dependencias.forEach((dep) => {
        // Paginate if a single dependency has more than MAX_IND_ROWS_PER_TABLE indicators
        const indChunks = [];
        for (
          let i = 0;
          i < dep.indicadores.length;
          i += MAX_IND_ROWS_PER_TABLE
        ) {
          indChunks.push(dep.indicadores.slice(i, i + MAX_IND_ROWS_PER_TABLE));
        }
        if (indChunks.length === 0) indChunks.push([]);

        indChunks.forEach((chunk, chunkIdx) => {
          const isLastChunk = chunkIdx === indChunks.length - 1;
          const totalRowsInTable = 1 + chunk.length + (isLastChunk ? 1 : 0);
          const neededHeight = 0.34 + totalRowsInTable * ROW_H + 0.18;

          if (currentY + neededHeight > SLIDE_MAX_Y && currentY > 1.3) {
            startStrategySlide("");
          }

          // Dependency section label above its dedicated table
          const depSuffix =
            indChunks.length > 1
              ? ` (Parte ${chunkIdx + 1}/${indChunks.length})`
              : "";
          currentSlide.addText(
            `Dependencia: ${dep.depNombre}${depSuffix}`,
            {
              x: 0.5,
              y: currentY,
              w: 12.333,
              h: 0.3,
              fontSize: 11,
              bold: true,
              color: COLORS.primary,
              fontFace: FONT_FACE,
            },
          );
          currentY += 0.32;

          const tableRows = [
            [
              {
                text: "Indicador",
                options: {
                  bold: true,
                  color: COLORS.white,
                  fill: { color: COLORS.headerBg },
                },
              },
              {
                text: "Meta Ejecutada",
                options: {
                  bold: true,
                  color: COLORS.white,
                  fill: { color: COLORS.headerBg },
                  align: "right",
                },
              },
            ],
          ];

          chunk.forEach((ind, idx) => {
            const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
            tableRows.push([
              { text: ind.nombre, options: { fill: { color: bg } } },
              {
                text: formatNumber(ind.executed),
                options: { fill: { color: bg }, align: "right" },
              },
            ]);
          });

          if (isLastChunk) {
            tableRows.push([
              {
                text: `Total ${dep.depNombre}`,
                options: { bold: true, fill: { color: COLORS.totalBg } },
              },
              {
                text: formatNumber(dep.executed),
                options: {
                  bold: true,
                  fill: { color: COLORS.totalBg },
                  align: "right",
                },
              },
            ]);
          }

          currentSlide.addTable(tableRows, {
            x: 0.5,
            y: currentY,
            w: 12.333,
            colW: [10.333, 2],
            fontSize: 9.5,
            fontFace: FONT_FACE,
            color: COLORS.textDark,
            border: { pt: 0.5, color: COLORS.border },
            valign: "middle",
            rowH: ROW_H,
          });

          currentY += totalRowsInTable * ROW_H + 0.22;
        });
      });
    });
  });

  // =========================================================================
  // 9. CLOSING SLIDE (2025 Slide 95 style)
  // =========================================================================
  const closingSlide = pptx.addSlide({ masterName: "MASTER_RESUMEN" });
  closingSlide.addText("MUCHAS GRACIAS POR SU ATENCIÓN", {
    x: 0.75,
    y: 3.0,
    w: 11.8,
    h: 1.2,
    fontSize: 36,
    bold: true,
    color: COLORS.primary,
    fontFace: FONT_FACE,
    align: "center",
    valign: "middle",
  });

  const fileName = `consolidado-planeacion-${selectedYear}.pptx`;

  if (download) {
    await pptx.writeFile({ fileName });
  }

  const blob = await pptx.write({ outputType: "blob" });
  return { blob, fileName };
};
