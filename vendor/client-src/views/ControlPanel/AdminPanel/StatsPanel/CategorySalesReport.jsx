import { useMemo, useState } from "react";

// ---- MATERIAL UI ----
import {
  Box,
  FormControl,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Tooltip,
  IconButton,
  InputLabel,
} from "@mui/material";
// ICONS
import {
  Refresh as RefreshIcon,
  Category as CategoryIcon,
  RestaurantMenu as RestaurantMenuIcon,
  Sell as SellIcon,
} from "@mui/icons-material";
// ---------------------

// ---- Shared ----
import { SummaryMetric } from "./shared/SummaryMetric.jsx";
import { ReportTableCard } from "./shared/ReportTableCard.jsx";
// ----------------

// ---- UTILS ----
import { formatCurrency } from "@/utils/orderCalculations.js";
import {
  buildCategoryRows,
  buildCustomOptionGroupsForTables,
  buildTopCustomOptionsRows,
} from "@/utils/statsReportUtils.js";
// ---------------

const tableHeadStyle = {
  fontFamily: "fontFamily.primary",
  textAlign: "center",
  textTransform: "uppercase",
  color: "primary.main",
};

const tableBodyStyle = {
  fontFamily: "fontFamily.secondary",
  textAlign: "center",
  color: "text.primary",
};

const getMonthLabel = (stats) =>
  `${stats?.date?.monthName || "Mes"} - ${stats?.date?.year || ""}`;

export const CategorySalesReport = ({
  monthlyStats = [],
  handleRefresh,
  refreshing = false,
}) => {
  const isElectronApp =
    typeof window !== "undefined" && Boolean(window.electronAPI);

  const [selectedGroup, setSelectedGroup] = useState("all");
  const [selectedMonthKey, setSelectedMonthKey] = useState("");

  const reportOptions = useMemo(
    () =>
      monthlyStats.map((stats) => ({
        key: `${stats?.date?.year}-${stats?.date?.month}`,
        label: getMonthLabel(stats),
        stats,
      })),
    [monthlyStats],
  );

  const activeMonthKey = reportOptions.some(
    (option) => option.key === selectedMonthKey,
  )
    ? selectedMonthKey
    : reportOptions[0]?.key || "";

  const selectedReport = useMemo(() => {
    if (reportOptions.length === 0) return null;
    return (
      reportOptions.find((option) => option.key === activeMonthKey)?.stats ||
      reportOptions[0].stats
    );
  }, [reportOptions, activeMonthKey]);

  const categoryRows = useMemo(
    () => buildCategoryRows(selectedReport?.productsByCategory || {}),
    [selectedReport],
  );

  const activitySummaries = useMemo(() => {
    const groups = selectedReport?.groupedCustomOptionsNormalized || [];

    const labels = new Map(
      (selectedReport?.reportConfig?.categories || []).map(({ key, label }) => [
        key,
        label,
      ]),
    );

    const keys = selectedReport?.reportConfig?.summaryGroups || ["fries"];

    return keys.map((key) => {
      const group = groups.find((entry) => entry.key === key);

      return {
        key,
        label: labels.get(key) || group?.label || key,
        quantity: Number(group?.effectiveQuantity ?? group?.quantity ?? 0),
      };
    });
  }, [selectedReport]);

  const customOptionGroupsForTables = useMemo(
    () =>
      buildCustomOptionGroupsForTables(
        selectedReport?.groupedCustomOptionsNormalized || [],
      ),
    [selectedReport],
  );

  // Un refresco puede quitar el grupo seleccionado del mes actual.
  const activeGroup = customOptionGroupsForTables.some(
    (group) => group.key === selectedGroup,
  )
    ? selectedGroup
    : "all";

  const visibleCustomOptionGroups = useMemo(() => {
    if (activeGroup === "all") return customOptionGroupsForTables;
    return customOptionGroupsForTables.filter(
      (group) => group.key === activeGroup,
    );
  }, [customOptionGroupsForTables, activeGroup]);

  const topCustomOptions = useMemo(
    () => buildTopCustomOptionsRows(selectedReport?.groupedCustomOptions || []),
    [selectedReport],
  );

  const topProducts = useMemo(
    () => selectedReport?.productsSales?.slice(0, 10) || [],
    [selectedReport],
  );

  if (!selectedReport) {
    return (
      <Paper sx={{ p: 2, width: "100%", bgcolor: "background.main" }}>
        {!refreshing && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Tooltip title="Actualizar ventas">
              <Box component="span">
                <IconButton
                  aria-label="Actualizar ventas"
                  onClick={handleRefresh}
                  disabled={refreshing || typeof handleRefresh !== "function"}
                  sx={{ color: "primary.main" }}
                >
                  <RefreshIcon fontSize="medium" />
                </IconButton>
              </Box>
            </Tooltip>

            <Typography
              sx={{ fontFamily: "fontFamily.primary", fontSize: "1.2rem" }}
            >
              REPORTE DE VENTAS POR CATEGORIA
            </Typography>
          </Box>
        )}

        <Typography
          sx={{ py: 3, textAlign: "center", fontFamily: "fontFamily.primary" }}
        >
          {refreshing
            ? "CARGANDO REPORTES MENSUALES..."
            : "NO HAY REPORTES MENSUALES DISPONIBLES."}
        </Typography>
      </Paper>
    );
  }

  return (
    <Box
      sx={{
        width: "100%",
        height: isElectronApp ? "calc(100vh - 112px)" : "auto",
        overflowY: isElectronApp ? "auto" : "visible",
        overflowX: isElectronApp ? "auto" : "visible",
        pr: isElectronApp ? 1 : 0,
        pb: isElectronApp ? 3 : 0,
      }}
    >
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 2,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.main",
        }}
      >
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={2}
          alignItems={{ xs: "stretch", md: "center" }}
          justifyContent="space-between"
        >
          <Box sx={{ display: "flex", flexDirection: "row", gap: 1 }}>
            <Tooltip title="Actualizar ventas">
              <Box component="span">
                <IconButton
                  aria-label="Actualizar ventas"
                  onClick={handleRefresh}
                  disabled={refreshing || typeof handleRefresh !== "function"}
                  sx={{ color: "primary.main" }}
                >
                  <RefreshIcon fontSize="medium" />
                </IconButton>
              </Box>
            </Tooltip>

            <Box sx={{ display: "flex", flexDirection: "column" }}>
              <Typography
                sx={{
                  fontFamily: "fontFamily.primary",
                  fontSize: "1.2rem",
                  color: "text.primary",
                }}
              >
                REPORTE DE VENTAS POR CATEGORIA
              </Typography>

              <Typography
                variant="body2"
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.secondary",
                }}
              >
                Datos calculados con pedidos finalizados del mes seleccionado.
              </Typography>
            </Box>
          </Box>

          <FormControl sx={{ minWidth: { xs: "100%", md: 260 } }}>
            <InputLabel id="category-report-month-label">
              Mes del reporte
            </InputLabel>

            <Select
              labelId="category-report-month-label"
              value={activeMonthKey}
              label="Mes del reporte"
              onChange={(event) => {
                setSelectedMonthKey(event.target.value);
                setSelectedGroup("all");
              }}
              sx={{
                fontFamily: "fontFamily.secondary",
                color: "text.primary",
              }}
            >
              {reportOptions.map((option) => (
                <MenuItem key={option.key} value={option.key}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(5, minmax(0, 1fr))",
          },
          gap: 2,
          mb: 2,
        }}
      >
        <SummaryMetric
          icon={<RestaurantMenuIcon color="primary" />}
          label="Unidades vendidas"
          value={selectedReport?.totalProductsSold || 0}
        />
        <SummaryMetric
          icon={<SellIcon color="primary" />}
          label="Venta total"
          value={formatCurrency(selectedReport?.totalAmount || 0)}
        />
        {activitySummaries.map((summary) => (
          <SummaryMetric
            key={summary.key}
            icon={<CategoryIcon color="primary" />}
            label={summary.label}
            value={summary.quantity}
          />
        ))}
      </Box>

      <Stack spacing={2} sx={{ width: "100%" }}>
        <Paper
          sx={{
            width: "100%",
            borderRadius: 2,
            overflow: "hidden",
            bgcolor: "background.main",
          }}
        >
          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "1.2rem",
              color: "text.primary",
              textAlign: "center",
              m: 2,
            }}
          >
            VENTAS POR CATEGORIA
          </Typography>

          <TableContainer sx={{ overflowX: "auto" }}>
            <Table
              sx={{
                minWidth: 620,
                border: "1px solid",
                borderColor: "background.main",
              }}
            >
              <TableHead sx={{ bgcolor: "background.paper" }}>
                <TableRow>
                  <TableCell sx={tableHeadStyle}>CATEGORIA</TableCell>
                  <TableCell sx={tableHeadStyle}>UNIDADES</TableCell>
                  <TableCell sx={tableHeadStyle}>TOTAL</TableCell>
                  <TableCell sx={tableHeadStyle}>
                    PRODUCTO MAS VENDIDO
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody sx={{ bgcolor: "background.default" }}>
                {categoryRows.map((row) => {
                  const topProduct = row.products[0];
                  return (
                    <TableRow key={row.categoryName}>
                      <TableCell sx={tableBodyStyle}>
                        {row.categoryName.toUpperCase()}
                      </TableCell>
                      <TableCell sx={tableBodyStyle}>
                        {row.totalQuantity}
                      </TableCell>
                      <TableCell sx={tableBodyStyle}>
                        {formatCurrency(row.totalAmount)}
                      </TableCell>
                      <TableCell sx={tableBodyStyle}>
                        {topProduct
                          ? `${topProduct.name} (${topProduct.quantity})`
                          : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper
          sx={{
            width: "100%",
            mt: 2,
            borderRadius: 2,
            overflow: "hidden",
            bgcolor: "background.main",
          }}
        >
          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "1.2rem",
              color: "text.primary",
              textAlign: "center",
              m: 2,
            }}
          >
            TOP 10 PRODUCTOS DEL MES
          </Typography>

          <TableContainer sx={{ overflowX: "auto" }}>
            <Table
              sx={{
                minWidth: 600,
                border: "1px solid",
                borderColor: "background.main",
              }}
            >
              <TableHead sx={{ bgcolor: "background.paper" }}>
                <TableRow>
                  <TableCell sx={tableHeadStyle}>PRODUCTO</TableCell>
                  <TableCell sx={tableHeadStyle}>UNIDADES</TableCell>
                  <TableCell sx={tableHeadStyle}>TOTAL</TableCell>
                </TableRow>
              </TableHead>

              <TableBody sx={{ bgcolor: "background.default" }}>
                {topProducts.map((product, index) => (
                  <TableRow
                    key={JSON.stringify([
                      product.key ||
                        product.productId ||
                        product.id ||
                        product.name,
                      index,
                    ])}
                  >
                    <TableCell sx={tableBodyStyle}>
                      {product.name.toUpperCase()}
                    </TableCell>
                    <TableCell sx={tableBodyStyle}>
                      {product.quantity}
                    </TableCell>
                    <TableCell sx={tableBodyStyle}>
                      {formatCurrency(product.totalPrice)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <Paper
          sx={{
            width: "100%",
            mt: 2,
            borderRadius: 2,
            overflow: "hidden",
            bgcolor: "background.main",
          }}
        >
          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "1.2rem",
              color: "text.primary",
              textAlign: "center",
              m: 2,
            }}
          >
            TOP 10 EXTRAS / OPCIONES
          </Typography>

          <TableContainer sx={{ overflowX: "auto" }}>
            <Table
              sx={{
                minWidth: 640,
                border: "1px solid",
                borderColor: "background.main",
              }}
            >
              <TableHead sx={{ bgcolor: "background.paper" }}>
                <TableRow>
                  <TableCell sx={tableHeadStyle}>ITEM</TableCell>
                  <TableCell sx={tableHeadStyle}>CANT.</TableCell>
                  <TableCell sx={tableHeadStyle}>OPCIONES</TableCell>
                  <TableCell sx={tableHeadStyle}>TOTAL ADICIONALES</TableCell>
                </TableRow>
              </TableHead>

              <TableBody sx={{ bgcolor: "background.default" }}>
                {topCustomOptions.length > 0 ? (
                  topCustomOptions.slice(0, 10).map((option, index) => (
                    <TableRow
                      key={JSON.stringify([
                        option.key || option.itemId || option.name,
                        index,
                      ])}
                    >
                      <TableCell sx={tableBodyStyle}>
                        {String(option.name || "").toUpperCase()}
                      </TableCell>

                      <TableCell sx={tableBodyStyle}>
                        {option.quantity}
                      </TableCell>

                      <TableCell sx={tableBodyStyle}>
                        {option.optionNames?.length > 0
                          ? option.optionNames.join(", ")
                          : "-"}
                      </TableCell>

                      <TableCell sx={tableBodyStyle}>
                        {formatCurrency(option.totalCost || 0)}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} sx={tableBodyStyle}>
                      NO HAY EXTRAS DETECTADOS EN ESTE PERIODO.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>

        <FormControl fullWidth>
          <InputLabel id="custom-option-group-label">
            Grupo de personalizaciones
          </InputLabel>

          <Select
            labelId="custom-option-group-label"
            label="Grupo de personalizaciones"
            value={activeGroup}
            onChange={(event) => setSelectedGroup(event.target.value)}
            sx={{ fontFamily: "fontFamily.secondary" }}
          >
            <MenuItem value="all" sx={{ fontFamily: "fontFamily.secondary" }}>
              Todos
            </MenuItem>

            {customOptionGroupsForTables.map((group) => (
              <MenuItem
                key={group.key}
                value={group.key}
                sx={{ fontFamily: "fontFamily.secondary" }}
              >
                {group.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Box sx={{ mt: 2 }}>
          <Typography
            sx={{
              fontFamily: "fontFamily.primary",
              fontSize: "1.2rem",
              color: "primary.main",
              mb: 2,
              textAlign: "center",
            }}
          >
            EXTRAS / OPCIONES VENDIDAS
          </Typography>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
            }}
          >
            {visibleCustomOptionGroups.length > 0 ? (
              visibleCustomOptionGroups.map((group) => (
                <ReportTableCard
                  key={group.key}
                  title={`${group.label} - ${group.quantity} u.`}
                  maxHeight={320}
                >
                  <Table
                    stickyHeader
                    size="small"
                    sx={{
                      minWidth: 520,
                      border: "1px solid",
                      borderColor: "background.main",
                    }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={tableHeadStyle}>ITEM</TableCell>
                        {group.key !== "fries" && (
                          <TableCell sx={tableHeadStyle}>OPCIÓN</TableCell>
                        )}
                        <TableCell sx={tableHeadStyle}>CANT.</TableCell>
                        <TableCell sx={tableHeadStyle}>
                          TOTAL ADICIONALES
                        </TableCell>
                      </TableRow>
                    </TableHead>

                    <TableBody sx={{ bgcolor: "background.default" }}>
                      {group.rows.map((row, rowIndex) => (
                        <TableRow
                          key={JSON.stringify([
                            group.key,
                            row.key || row.itemId || row.name,
                            row.optionName,
                            rowIndex,
                          ])}
                        >
                          <TableCell sx={tableBodyStyle}>
                            {String(row.name || "").toUpperCase()}
                          </TableCell>

                          {group.key !== "fries" && (
                            <TableCell sx={tableBodyStyle}>
                              {row.optionName || "-"}
                            </TableCell>
                          )}

                          <TableCell sx={tableBodyStyle}>
                            {row.effectiveQuantity ?? row.quantity ?? 0}
                          </TableCell>

                          <TableCell sx={tableBodyStyle}>
                            {formatCurrency(row.totalCost || 0)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ReportTableCard>
              ))
            ) : (
              <Paper
                sx={{
                  p: 3,
                  textAlign: "center",
                  bgcolor: "background.paper",
                  gridColumn: "1 / -1",
                }}
              >
                <Typography sx={{ fontFamily: "fontFamily.primary" }}>
                  NO HAY EXTRAS DETECTADOS EN ESTE PERIODO.
                </Typography>
              </Paper>
            )}
          </Box>
        </Box>
      </Stack>
    </Box>
  );
};
