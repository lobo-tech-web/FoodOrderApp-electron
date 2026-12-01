import { useState, useEffect, useCallback, useRef } from "react";

// ---- MATERIAL UI ----
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  TablePagination,
  Button,
  Tooltip,
  IconButton,
  LinearProgress,
  Alert,
} from "@mui/material";
// ICONS
import {
  Refresh as RefreshIcon,
  Print as PrintIcon,
} from "@mui/icons-material";
// ---------------------

// ---- COMPONENTS ----
import { PrintDailySalesTicket } from "./PrintDailySalesTicket/PrintDailySalesTicket.jsx";
import { CategorySalesReport } from "./CategorySalesReport.jsx";
// --------------------

// ---- CONTEXT ----
import {
  getDailyOrdersStatsServices,
  getMonthlyOrdersServices,
} from "@/services/orders.js";
// -----------------

// ---- HOOKS ----
import { useAlert } from "@/hooks/Alert.jsx";
// ---------------

// ---- STYLES ----
const tableHeadStyle = {
  color: "primary.main",
  textAlign: "center",
  fontFamily: "fontFamily.primary",
};

const tableBodyStyle = {
  color: "text.primary",
  textAlign: "center",
  fontFamily: "fontFamily.secondary",
};
// ----------------

export const StatsPanel = ({ user, reportType = "daily" }) => {
  const isElectronApp =
    typeof window !== "undefined" && Boolean(window.electronAPI);
  const { AlertComponent, showAlert } = useAlert();
  const [loading, setLoading] = useState(false);

  const isDailyReport = reportType === "daily";

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  // Cada vista conserva solamente respuestas de su local y tipo de estadística.
  const scopeKey = `${user?.id || ""}:${reportType}`;
  const currentScope = useRef(scopeKey);
  currentScope.current = scopeKey;
  const inFlight = useRef(null);

  const [statsResult, setStatsResult] = useState({ key: null, rows: [] });
  const [statsError, setStatsError] = useState("");
  const orderStats = statsResult.key === scopeKey ? statsResult.rows : [];

  const fetchStats = useCallback(
    async ({ notify = true } = {}) => {
      if (!user?.id || inFlight.current?.key === scopeKey) return;
      const request = { key: scopeKey };
      inFlight.current = request;

      setLoading(true);
      setStatsError("");
      try {
        const rows = isDailyReport
          ? await getDailyOrdersStatsServices(user.id)
          : await getMonthlyOrdersServices(user.id);

        if (!Array.isArray(rows)) {
          throw new Error("El servidor no devolvió estadísticas válidas");
        }

        if (currentScope.current !== scopeKey || inFlight.current !== request) {
          return;
        }

        setStatsResult({ key: scopeKey, rows });
        setPage(0);

        if (notify) showAlert("Estadísticas actualizadas", "success");
      } catch (error) {
        if (currentScope.current !== scopeKey || inFlight.current !== request) {
          return;
        }

        const message =
          typeof error === "string"
            ? error
            : error?.message || "Error al obtener las estadísticas";

        setStatsError(message);
        showAlert(message, "error");
      } finally {
        if (currentScope.current === scopeKey && inFlight.current === request) {
          inFlight.current = null;
          setLoading(false);
        }
      }
    },
    [isDailyReport, scopeKey, user?.id, showAlert],
  );

  useEffect(() => {
    currentScope.current = scopeKey;
    fetchStats({ notify: false });
    return () => {
      if (currentScope.current === scopeKey) currentScope.current = null;
    };
  }, [fetchStats, scopeKey]);

  // Estado para el modal de impresión
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedDayStats, setSelectedDayStats] = useState(null);

  const handleOpenPrintModal = (stats) => {
    setSelectedDayStats(stats);
    setIsPrintModalOpen(true);
  };

  // Función para cerrar el modal de impresión
  const handleClosePrintModal = () => {
    setIsPrintModalOpen(false);
    setSelectedDayStats(null);
  };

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
      {loading && (
        <LinearProgress aria-label="Actualizando estadísticas" sx={{ mb: 1 }} />
      )}

      {statsError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {statsError}
        </Alert>
      )}

      {/* STATS */}
      {reportType === "categories" ? (
        <CategorySalesReport
          monthlyStats={orderStats}
          handleRefresh={fetchStats}
          refreshing={loading}
        />
      ) : (
        <Paper
          sx={{
            width: "100%",
            mb: 2,
            borderRadius: 2,
            overflow: "hidden",
            border: "1px solid",
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: "row",
              bgcolor: "background.main",
              gap: 1,
              p: 2,
            }}
          >
            <Tooltip title="Actualizar ventas">
              <Box component="span">
                <IconButton
                  aria-label="Actualizar ventas"
                  onClick={fetchStats}
                  disabled={loading || !user?.id}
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
                {isDailyReport ? "VENTAS DIARIAS" : "VENTAS MENSUALES"}
              </Typography>

              <Typography
                variant="body2"
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.secondary",
                }}
              >
                {isDailyReport
                  ? "Datos calculados con pedidos finalizados de los días registrados."
                  : "Datos calculados con pedidos finalizados de los meses registrados."}
              </Typography>
            </Box>
          </Box>

          <TableContainer>
            <Table aria-label="collapsible table">
              <TableHead sx={{ bgcolor: "background.paper" }}>
                <TableRow sx={{ textAlign: "center" }}>
                  <TableCell sx={tableHeadStyle}>FECHA</TableCell>
                  <TableCell sx={tableHeadStyle}>TOTAL DE PEDIDOS</TableCell>
                  <TableCell sx={tableHeadStyle}>VENTA TOTAL</TableCell>
                  <TableCell sx={tableHeadStyle}>IMPRIMIR VENTAS</TableCell>
                </TableRow>
              </TableHead>

              <TableBody sx={{ bgcolor: "background.default" }}>
                {orderStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} sx={tableBodyStyle}>
                      {loading
                        ? "CARGANDO ESTADÍSTICAS..."
                        : "NO HAY ESTADÍSTICAS DISPONIBLES."}
                    </TableCell>
                  </TableRow>
                )}
                {(rowsPerPage > 0
                  ? orderStats.slice(
                      page * rowsPerPage,
                      page * rowsPerPage + rowsPerPage,
                    )
                  : orderStats
                ).map((stats, index) => (
                  <TableRow key={index} sx={{ textAlign: "center" }}>
                    <TableCell component="th" scope="row" sx={tableBodyStyle}>
                      {isDailyReport
                        ? `${stats?.date?.day} - ${stats?.date?.monthName} - ${stats?.date?.year}`
                        : `${stats?.date?.monthName} - ${stats?.date?.year}`}
                    </TableCell>

                    <TableCell component="th" scope="row" sx={tableBodyStyle}>
                      {stats?.totalOrders}
                    </TableCell>

                    <TableCell component="th" scope="row" sx={tableBodyStyle}>
                      ${stats?.totalAmount?.toLocaleString("es-AR")}
                    </TableCell>

                    <TableCell component="th" scope="row" sx={tableBodyStyle}>
                      <Button
                        variant="outlined"
                        startIcon={<PrintIcon />}
                        onClick={() => handleOpenPrintModal(stats)}
                        size="small"
                        sx={{
                          fontFamily: "fontFamily.terciary",
                          borderColor: "primary.main",
                          color: "primary.main",
                          "&:hover": {
                            bgcolor: "primary.secondary",
                          },
                        }}
                      >
                        Imprimir
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {orderStats.length > 0 && (
            <TablePagination
              rowsPerPageOptions={[10, 20, 30, 50]}
              component="div"
              count={orderStats.length}
              rowsPerPage={rowsPerPage}
              page={page}
              onPageChange={handleChangePage}
              onRowsPerPageChange={handleChangeRowsPerPage}
              labelRowsPerPage="Mostrar por página:"
              labelDisplayedRows={({ from, to, count }) =>
                `${from}–${to} de ${count !== -1 ? count : `más de ${to}`}`
              }
              sx={{
                fontFamily: "fontFamily.primary",
                bgcolor: "background.paper",
                color: "text.primary",
              }}
            />
          )}
        </Paper>
      )}

      {/* Modal de impresión del reporte diario */}
      {isPrintModalOpen && (
        <PrintDailySalesTicket
          open={isPrintModalOpen}
          onClose={handleClosePrintModal}
          dayStats={selectedDayStats}
          restaurantName={
            user?.businessName || user?.restaurantName || user?.name || "LOCAL"
          }
        />
      )}

      {AlertComponent}
    </Box>
  );
};
