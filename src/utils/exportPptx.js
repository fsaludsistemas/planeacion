import PptxGenJS from "pptxgenjs";
import logoUnivalleUrl from "../assets/images/logounivalle.svg";

const COLORS = {
  primary: "B71C1C", // Univalle red
  primaryDark: "7F0000",
  secondary: "1E3A5F",
  accent: "1976D2",
  bgLight: "F8F9FA",
  white: "FFFFFF",
  textDark: "1F2937",
  textMuted: "6B7280",
  border: "D1D5DB",
  headerBg: "1E3A5F",
  rowAlt: "F3F4F6",
  totalBg: "E5E7EB",
  // Execution color ranges
  superior: "90EE90",
  alto: "ADD8E6",
  medio: "FFF176",
  bajo: "FA8072",
  sinRegistro: "E5E7EB",
};

const CHART_PALETTE = [
  "1E3A5F",
  "B71C1C",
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
 * Converts the imported SVG logo URL into a crisp PNG data URL for PowerPoint.
 */
const loadLogoAsPngDataUrl = () =>
  new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const width = 960;
        const height = 108;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/png"));
      };
      img.onerror = () => resolve(null);
      img.src = logoUnivalleUrl;
    } catch {
      resolve(null);
    }
  });

const addSlideHeader = (slide, title, subtitle, pageNum) => {
  // Top accent bar
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.12,
    fill: { color: COLORS.primary },
    line: { color: COLORS.primary },
  });

  // Title (auto-wraps cleanly if long)
  slide.addText(title, {
    x: 0.5,
    y: 0.24,
    w: 12.333,
    h: 0.62,
    fontSize: 14,
    bold: true,
    color: COLORS.secondary,
    fontFace: "Calibri",
    valign: "top",
  });

  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.5,
      y: 0.9,
      w: 12.333,
      h: 0.26,
      fontSize: 10,
      color: COLORS.textMuted,
      fontFace: "Calibri",
    });
  }

  // Divider line
  slide.addShape("line", {
    x: 0.5,
    y: 1.22,
    w: 12.333,
    h: 0,
    line: { color: COLORS.border, width: 1 },
  });

  // Footer
  slide.addText(
    "Oficina de Planeación — Facultad de Salud | Universidad del Valle",
    {
      x: 0.5,
      y: 7.12,
      w: 8.5,
      h: 0.25,
      fontSize: 9,
      color: COLORS.textMuted,
      fontFace: "Calibri",
    },
  );

  if (pageNum) {
    slide.addText(`Página ${pageNum}`, {
      x: 11.3,
      y: 7.12,
      w: 1.5,
      h: 0.25,
      fontSize: 9,
      color: COLORS.textMuted,
      align: "right",
      fontFace: "Calibri",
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

const addDependencySectionSlides = (pptx, title, stats, year, getPageNum) => {
  const { list, totals } = stats;

  // Slide A: Summary Table (paginated if > 13 rows)
  const MAX_ROWS_PER_SLIDE = 13;
  const chunks = [];
  for (let i = 0; i < list.length; i += MAX_ROWS_PER_SLIDE) {
    chunks.push(list.slice(i, i + MAX_ROWS_PER_SLIDE));
  }
  if (chunks.length === 0) chunks.push([]);

  chunks.forEach((chunk, chunkIdx) => {
    const slide = pptx.addSlide();
    const isLast = chunkIdx === chunks.length - 1;
    addSlideHeader(
      slide,
      `${title} — Resumen de Indicadores y Avance (${year})`,
      chunks.length > 1
        ? `Consolidado completo (Parte ${chunkIdx + 1} de ${chunks.length})`
        : "Consolidado completo por dependencia",
      getPageNum(),
    );

    const rows = [
      [
        {
          text: title,
          options: {
            bold: true,
            color: COLORS.white,
            fill: { color: COLORS.headerBg },
          },
        },
        {
          text: "# Indicadores",
          options: {
            bold: true,
            color: COLORS.white,
            fill: { color: COLORS.headerBg },
            align: "center",
          },
        },
        {
          text: "Meta Planeada",
          options: {
            bold: true,
            color: COLORS.white,
            fill: { color: COLORS.headerBg },
            align: "right",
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
        {
          text: "% Avance",
          options: {
            bold: true,
            color: COLORS.white,
            fill: { color: COLORS.headerBg },
            align: "center",
          },
        },
      ],
    ];

    chunk.forEach((item, idx) => {
      const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
      rows.push([
        { text: item.nombre, options: { fill: { color: bg } } },
        {
          text: String(item.rawCount),
          options: { fill: { color: bg }, align: "center" },
        },
        {
          text: formatNumber(item.planned),
          options: { fill: { color: bg }, align: "right" },
        },
        {
          text: formatNumber(item.executed),
          options: { fill: { color: bg }, align: "right" },
        },
        {
          text: item.execPercentStr,
          options: {
            bold: true,
            fill: { color: getColorForPercent(item.execPercentStr) },
            align: "center",
          },
        },
      ]);
    });

    if (isLast) {
      rows.push([
        {
          text: `TOTAL ${title.toUpperCase()}`,
          options: { bold: true, fill: { color: COLORS.totalBg } },
        },
        {
          text: String(totals.numIndicadores),
          options: {
            bold: true,
            fill: { color: COLORS.totalBg },
            align: "center",
          },
        },
        {
          text: formatNumber(totals.planned),
          options: {
            bold: true,
            fill: { color: COLORS.totalBg },
            align: "right",
          },
        },
        {
          text: formatNumber(totals.executed),
          options: {
            bold: true,
            fill: { color: COLORS.totalBg },
            align: "right",
          },
        },
        {
          text: totals.execPercentStr,
          options: {
            bold: true,
            fill: { color: getColorForPercent(totals.execPercentStr) },
            align: "center",
          },
        },
      ]);
    }

    slide.addTable(rows, {
      x: 0.5,
      y: 1.35,
      w: 12.333,
      colW: [5.5, 1.5, 1.8, 1.8, 1.733],
      fontSize: 10,
      fontFace: "Calibri",
      color: COLORS.textDark,
      border: { pt: 0.5, color: COLORS.border },
      valign: "middle",
      rowH: 0.36,
    });
  });

  // Slide B: Pie Chart ONLY for % de Avance (no indicator count pie chart)
  if (list.length > 0) {
    const chartSlide = pptx.addSlide();
    addSlideHeader(
      chartSlide,
      `${title} — Gráfico de Torta de Avance (${year})`,
      `Porcentaje de ejecución por ${title.toLowerCase()} (Total global: ${totals.execPercentStr})`,
      getPageNum(),
    );

    const labels = list.map((i) =>
      i.nombre.length > 34 ? `${i.nombre.slice(0, 32)}...` : i.nombre,
    );

    chartSlide.addChart(
      pptx.ChartType.pie,
      [
        {
          name: "% Avance",
          labels,
          values: list.map((i) =>
            i.execPercentNum > 0 ? i.execPercentNum : 0.01,
          ),
        },
      ],
      {
        x: 1.5,
        y: 1.2,
        w: 10.3,
        h: 5.7,
        showTitle: true,
        title: `% de Avance por ${title === "Oficinas" ? "Oficina" : "Escuela"}`,
        titleFontSize: 13,
        titleColor: COLORS.secondary,
        showLegend: true,
        legendPos: "r",
        legendFontSize: 9,
        showValue: true,
        dataLabelColor: COLORS.white,
        dataLabelFontSize: 10,
        chartColors: CHART_PALETTE.slice(0, list.length),
      },
    );
  }
};

export const exportConsolidatedToPptx = async ({
  indicators,
  ejesCatalog,
  convergentes,
  dependencias,
  metas,
  avances,
  selectedYear,
}) => {
  const logoPngDataUrl = await loadLogoAsPngDataUrl();

  const {
    oficinasStats,
    escuelasStats,
    globalDepTotals,
    ejesStats,
    indicatorColorCounts,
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

  let pageCounter = 0;
  const nextPage = () => {
    pageCounter += 1;
    return pageCounter;
  };

  // =========================================================================
  // 1. COVER SLIDE (Presentation only, NO figures)
  // =========================================================================
  const cover = pptx.addSlide();
  cover.background = { color: COLORS.bgLight };

  // Left vertical red accent bar
  cover.addShape("rect", {
    x: 0,
    y: 0,
    w: 0.45,
    h: 7.5,
    fill: { color: COLORS.primary },
    line: { color: COLORS.primary },
  });

  // Top-right University Logo
  if (logoPngDataUrl) {
    cover.addImage({
      data: logoPngDataUrl,
      x: 9.0,
      y: 0.45,
      w: 3.85,
      h: 0.433,
    });
  }

  // Main Cover Title
  cover.addText(
    [
      {
        text: "Cumplimiento Metas - Matriz de Direccionamiento Estratégico\n",
        options: {
          fontSize: 32,
          bold: true,
          color: COLORS.secondary,
          breakLine: true,
        },
      },
      {
        text: "Facultad de Salud\n",
        options: {
          fontSize: 28,
          bold: true,
          color: COLORS.primary,
          breakLine: true,
        },
      },
      {
        text: `${selectedYear}`,
        options: {
          fontSize: 26,
          bold: true,
          color: COLORS.secondary,
        },
      },
    ],
    {
      x: 1.0,
      y: 2.0,
      w: 11.4,
      h: 2.4,
      fontFace: "Calibri",
      valign: "top",
    },
  );

  // Decorative divider
  cover.addShape("rect", {
    x: 1.0,
    y: 4.55,
    w: 3.2,
    h: 0.06,
    fill: { color: COLORS.primary },
    line: { color: COLORS.primary },
  });

  // Subtitle below title
  cover.addText(
    "Informe elaborado por la oficina de planeación facultad de salud",
    {
      x: 1.0,
      y: 4.85,
      w: 11.0,
      h: 0.45,
      fontSize: 15,
      color: COLORS.textMuted,
      fontFace: "Calibri",
    },
  );

  // =========================================================================
  // 2. TOTALES GENERALES (SUMA DE OFICINAS Y ESCUELAS) - Sin gráfica de avance global
  // =========================================================================
  const totalsSlide = pptx.addSlide();
  addSlideHeader(
    totalsSlide,
    `Totales Consolidados — Oficinas y Escuelas (${selectedYear})`,
    "Suma total de indicadores, metas y porcentaje de avance global",
    nextPage(),
  );

  const totalsTableRows = [
    [
      {
        text: "Tipo de Dependencia",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
        },
      },
      {
        text: "# Dependencias",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
      {
        text: "# Indicadores",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
      {
        text: "Meta Planeada",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "right",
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
      {
        text: "% Avance",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
    ],
    [
      { text: "Oficinas", options: { bold: true } },
      {
        text: String(oficinasStats.list.length),
        options: { align: "center" },
      },
      {
        text: String(oficinasStats.totals.numIndicadores),
        options: { align: "center" },
      },
      {
        text: formatNumber(oficinasStats.totals.planned),
        options: { align: "right" },
      },
      {
        text: formatNumber(oficinasStats.totals.executed),
        options: { align: "right" },
      },
      {
        text: oficinasStats.totals.execPercentStr,
        options: {
          bold: true,
          align: "center",
          fill: {
            color: getColorForPercent(oficinasStats.totals.execPercentStr),
          },
        },
      },
    ],
    [
      {
        text: "Escuelas",
        options: { bold: true, fill: { color: COLORS.rowAlt } },
      },
      {
        text: String(escuelasStats.list.length),
        options: { align: "center", fill: { color: COLORS.rowAlt } },
      },
      {
        text: String(escuelasStats.totals.numIndicadores),
        options: { align: "center", fill: { color: COLORS.rowAlt } },
      },
      {
        text: formatNumber(escuelasStats.totals.planned),
        options: { align: "right", fill: { color: COLORS.rowAlt } },
      },
      {
        text: formatNumber(escuelasStats.totals.executed),
        options: { align: "right", fill: { color: COLORS.rowAlt } },
      },
      {
        text: escuelasStats.totals.execPercentStr,
        options: {
          bold: true,
          align: "center",
          fill: {
            color: getColorForPercent(escuelasStats.totals.execPercentStr),
          },
        },
      },
    ],
    [
      {
        text: "TOTAL GENERAL (Oficinas + Escuelas)",
        options: { bold: true, fill: { color: COLORS.totalBg } },
      },
      {
        text: String(oficinasStats.list.length + escuelasStats.list.length),
        options: {
          bold: true,
          align: "center",
          fill: { color: COLORS.totalBg },
        },
      },
      {
        text: String(globalDepTotals.numIndicadores),
        options: {
          bold: true,
          align: "center",
          fill: { color: COLORS.totalBg },
        },
      },
      {
        text: formatNumber(globalDepTotals.planned),
        options: {
          bold: true,
          align: "right",
          fill: { color: COLORS.totalBg },
        },
      },
      {
        text: formatNumber(globalDepTotals.executed),
        options: {
          bold: true,
          align: "right",
          fill: { color: COLORS.totalBg },
        },
      },
      {
        text: globalDepTotals.execPercentStr,
        options: {
          bold: true,
          align: "center",
          fill: { color: getColorForPercent(globalDepTotals.execPercentStr) },
        },
      },
    ],
  ];

  totalsSlide.addTable(totalsTableRows, {
    x: 0.5,
    y: 1.25,
    w: 12.333,
    colW: [3.6, 1.6, 1.6, 1.9, 1.9, 1.733],
    fontSize: 11,
    fontFace: "Calibri",
    color: COLORS.textDark,
    border: { pt: 0.5, color: COLORS.border },
    valign: "middle",
    rowH: 0.45,
  });

  // Centered pie chart for Oficinas vs. Escuelas indicator distribution
  totalsSlide.addChart(
    pptx.ChartType.pie,
    [
      {
        name: "Indicadores",
        labels: ["Oficinas", "Escuelas"],
        values: [
          oficinasStats.totals.numIndicadores || 0.01,
          escuelasStats.totals.numIndicadores || 0.01,
        ],
      },
    ],
    {
      x: 3.1,
      y: 3.3,
      w: 7.1,
      h: 3.6,
      showTitle: true,
      title: "Distribución de Indicadores (Oficinas vs. Escuelas)",
      titleFontSize: 12,
      titleColor: COLORS.secondary,
      showLegend: true,
      legendPos: "b",
      showPercent: true,
      showValue: true,
      dataLabelColor: COLORS.white,
      chartColors: [COLORS.accent, "2E7D32"],
    },
  );

  // =========================================================================
  // 3. OFICINAS & ESCUELAS (TABLES + % AVANCE PIE CHART ONLY)
  // =========================================================================
  addDependencySectionSlides(
    pptx,
    "Oficinas",
    oficinasStats,
    selectedYear,
    nextPage,
  );
  addDependencySectionSlides(
    pptx,
    "Escuelas",
    escuelasStats,
    selectedYear,
    nextPage,
  );

  // =========================================================================
  // 4. PORCENTAJE DE AVANCE POR EJE (Sin gráfico de barras)
  // =========================================================================
  const ejesSlide = pptx.addSlide();
  addSlideHeader(
    ejesSlide,
    `Porcentaje de Avance por Eje (${selectedYear})`,
    "Consolidado de indicadores y ejecución por eje estratégico",
    nextPage(),
  );

  const ejeRows = [
    [
      {
        text: "Eje",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
        },
      },
      {
        text: "# Indicadores",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
      {
        text: "Meta Planeada",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "right",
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
      {
        text: "% Avance",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
    ],
  ];

  ejesStats.forEach((eje, idx) => {
    const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
    ejeRows.push([
      { text: eje.ejeNombre, options: { fill: { color: bg } } },
      {
        text: String(eje.numIndicadores),
        options: { fill: { color: bg }, align: "center" },
      },
      {
        text: formatNumber(eje.planned),
        options: { fill: { color: bg }, align: "right" },
      },
      {
        text: formatNumber(eje.executed),
        options: { fill: { color: bg }, align: "right" },
      },
      {
        text: eje.execPercentStr,
        options: {
          bold: true,
          fill: { color: getColorForPercent(eje.execPercentStr) },
          align: "center",
        },
      },
    ]);
  });

  ejesSlide.addTable(ejeRows, {
    x: 0.5,
    y: 1.25,
    w: 12.333,
    colW: [5.5, 1.5, 1.8, 1.8, 1.733],
    fontSize: 11,
    fontFace: "Calibri",
    color: COLORS.textDark,
    border: { pt: 0.5, color: COLORS.border },
    valign: "middle",
    rowH: 0.45,
  });

  // =========================================================================
  // 5. TABLA DE INDICADORES POR RANGO DE EJECUCIÓN (Sin gráfico de torta)
  // =========================================================================
  const colorSlide = pptx.addSlide();
  addSlideHeader(
    colorSlide,
    `Indicadores por Rango de Ejecución (${selectedYear})`,
    "Distribución de indicadores consolidados según su porcentaje de avance",
    nextPage(),
  );

  const totalColorIndicators = Object.values(indicatorColorCounts).reduce(
    (sum, n) => sum + n,
    0,
  );

  const colorDefinitions = [
    {
      label: "Mayores de 90%",
      count: indicatorColorCounts.superior,
      color: COLORS.superior,
    },
    {
      label: "Entre 50% y 90%",
      count: indicatorColorCounts.alto,
      color: COLORS.alto,
    },
    {
      label: "Entre 30% y 49%",
      count: indicatorColorCounts.medio,
      color: COLORS.medio,
    },
    {
      label: "Entre 1% y 29%",
      count: indicatorColorCounts.bajo,
      color: COLORS.bajo,
    },
    {
      label: "Sin registro",
      count: indicatorColorCounts.sinRegistro,
      color: COLORS.sinRegistro,
    },
  ];

  const colorRows = [
    [
      {
        text: "Rango de Ejecución",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
        },
      },
      {
        text: "Cantidad de Indicadores",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
      {
        text: "% del Total",
        options: {
          bold: true,
          color: COLORS.white,
          fill: { color: COLORS.headerBg },
          align: "center",
        },
      },
    ],
  ];

  colorDefinitions.forEach((item) => {
    const pct = totalColorIndicators
      ? `${((item.count / totalColorIndicators) * 100).toFixed(1).replace(".", ",")}%`
      : "0,0%";
    colorRows.push([
      {
        text: item.label,
        options: { bold: true, fill: { color: item.color } },
      },
      {
        text: String(item.count),
        options: { bold: true, align: "center", fill: { color: item.color } },
      },
      {
        text: pct,
        options: { align: "center", fill: { color: item.color } },
      },
    ]);
  });

  colorRows.push([
    {
      text: "TOTAL INDICADORES",
      options: { bold: true, fill: { color: COLORS.totalBg } },
    },
    {
      text: String(totalColorIndicators),
      options: { bold: true, align: "center", fill: { color: COLORS.totalBg } },
    },
    {
      text: "100,0%",
      options: { bold: true, align: "center", fill: { color: COLORS.totalBg } },
    },
  ]);

  colorSlide.addTable(colorRows, {
    x: 2.0,
    y: 1.5,
    w: 9.333,
    colW: [4.333, 2.6, 2.4],
    fontSize: 12,
    fontFace: "Calibri",
    color: COLORS.textDark,
    border: { pt: 0.5, color: COLORS.border },
    valign: "middle",
    rowH: 0.58,
  });

  // =========================================================================
  // 6. DETALLE POR EJE (Separador) -> ESTRATEGIA -> TABLA POR DEPENDENCIA
  // =========================================================================
  const MAX_IND_ROWS_PER_TABLE = 11;
  const ROW_H = 0.36;
  const SLIDE_MAX_Y = 6.85;

  detailTree.forEach((ejeNode) => {
    // Section separator slide for the Eje (Title ONLY, avoiding overlap on strategy slides)
    const ejeSeparator = pptx.addSlide();
    ejeSeparator.background = { color: COLORS.bgLight };
    ejeSeparator.addShape("rect", {
      x: 0,
      y: 0,
      w: 0.45,
      h: 7.5,
      fill: { color: COLORS.secondary },
      line: { color: COLORS.secondary },
    });
    ejeSeparator.addText("DETALLE POR EJE ESTRATÉGICO", {
      x: 1.0,
      y: 2.2,
      w: 11.0,
      h: 0.4,
      fontSize: 13,
      bold: true,
      color: COLORS.primary,
      fontFace: "Calibri",
    });
    ejeSeparator.addText(ejeNode.ejeNombre, {
      x: 1.0,
      y: 2.7,
      w: 11.3,
      h: 1.4,
      fontSize: 30,
      bold: true,
      color: COLORS.secondary,
      fontFace: "Calibri",
      valign: "top",
    });
    ejeSeparator.addShape("rect", {
      x: 1.0,
      y: 4.35,
      w: 3.0,
      h: 0.06,
      fill: { color: COLORS.primary },
      line: { color: COLORS.primary },
    });
    ejeSeparator.addText(
      `${ejeNode.estrategias.length} estrategia(s) convergente(s) — Año ${selectedYear}`,
      {
        x: 1.0,
        y: 4.6,
        w: 10.0,
        h: 0.4,
        fontSize: 14,
        color: COLORS.textMuted,
        fontFace: "Calibri",
      },
    );
    ejeSeparator.addText(`Página ${nextPage()}`, {
      x: 11.3,
      y: 7.12,
      w: 1.5,
      h: 0.25,
      fontSize: 9,
      color: COLORS.textMuted,
      align: "right",
      fontFace: "Calibri",
    });

    // Strategy slides inside this Eje (header shows ONLY the Strategy title)
    ejeNode.estrategias.forEach((estNode) => {
      let currentSlide = null;
      let currentY = 1.4;

      const startStrategySlide = (partLabel = "") => {
        const shortConvTitle = truncateStrategyTitle(estNode.convNombre);
        currentSlide = pptx.addSlide();
        addSlideHeader(
          currentSlide,
          `${shortConvTitle}${partLabel}`,
          `Avance consolidado de la estrategia: ${estNode.execPercentStr} | Meta planeada: ${formatNumber(estNode.planned)} | Meta ejecutada: ${formatNumber(estNode.executed)}`,
          nextPage(),
        );
        currentY = 1.4;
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
              fontFace: "Calibri",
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
                text: "Meta Planeada",
                options: {
                  bold: true,
                  color: COLORS.white,
                  fill: { color: COLORS.headerBg },
                  align: "right",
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
              {
                text: "% Avance",
                options: {
                  bold: true,
                  color: COLORS.white,
                  fill: { color: COLORS.headerBg },
                  align: "center",
                },
              },
            ],
          ];

          chunk.forEach((ind, idx) => {
            const bg = idx % 2 === 1 ? COLORS.rowAlt : COLORS.white;
            tableRows.push([
              { text: ind.nombre, options: { fill: { color: bg } } },
              {
                text: formatNumber(ind.planned),
                options: { fill: { color: bg }, align: "right" },
              },
              {
                text: formatNumber(ind.executed),
                options: { fill: { color: bg }, align: "right" },
              },
              {
                text: ind.execPercentStr,
                options: {
                  bold: true,
                  fill: { color: getColorForPercent(ind.execPercentStr) },
                  align: "center",
                },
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
                text: formatNumber(dep.planned),
                options: {
                  bold: true,
                  fill: { color: COLORS.totalBg },
                  align: "right",
                },
              },
              {
                text: formatNumber(dep.executed),
                options: {
                  bold: true,
                  fill: { color: COLORS.totalBg },
                  align: "right",
                },
              },
              {
                text: dep.execPercentStr,
                options: {
                  bold: true,
                  fill: { color: getColorForPercent(dep.execPercentStr) },
                  align: "center",
                },
              },
            ]);
          }

          currentSlide.addTable(tableRows, {
            x: 0.5,
            y: currentY,
            w: 12.333,
            colW: [7.533, 1.65, 1.65, 1.5],
            fontSize: 9.5,
            fontFace: "Calibri",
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

  await pptx.writeFile({
    fileName: `consolidado-planeacion-${selectedYear}.pptx`,
  });
};
