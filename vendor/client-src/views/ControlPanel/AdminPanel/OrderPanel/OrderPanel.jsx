import { useState, useEffect, useMemo, useCallback, useRef } from "react";

// ---- MATERIAL UI ----
import {
  Alert,
  Box,
  Checkbox,
  LinearProgress,
  Paper,
  Popover,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  CircularProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  Typography,
} from "@mui/material";
// -----------------------

// ---- COMPONENTS ----
import { AdminOrderNavbar } from "./AdminOrderNavbar/AdminOrderNavbar.jsx";
import { ModalEditOrder } from "@/components/PanelComponents/ModalEditOrder/ModalEditOrder.jsx";
import { OrderInfo } from "./OrderInfo/OrderInfo.jsx";
import { OrderTableFilters } from "./OrderTableFilters/OrderTableFilters.jsx";
import { OrderStatusIndicator } from "./OrderStatusIndicator/OrderStatusIndicator.jsx";
import { OrderSummaryIndicator } from "./OrderSummaryIndicator/OrderSummaryIndicator.jsx";
import { RiderCountIndicator } from "./RiderCountIndicator/RiderCountIndicator.jsx";
import { ModalConfirmOrderPaid } from "@/components/PanelComponents/ModalConfirmOrderPaid/ModalConfirmOrderPaid.jsx";
import { ModalConfirmCancelOrderPayment } from "@/components/PanelComponents/ModalConfirmCancelOrderPayment/ModalConfirmCancelOrderPayment.jsx";
// ---------------------

// ---- CONTEXT ----
import { useOrders } from "@/context/Orders.jsx";
// -----------------

// ---- HOOKS ----
import { useAlert } from "@/hooks/Alert.jsx";
import { useOrderRealtime } from "@/hooks/useOrderRealtime.js";
// ---------------

// ---- UTILS ----
import { useOrderPanelData } from "@/hooks/useOrderPanelData.js";
import {
  filterOrdersByStatuses,
  getOrderStatusesLabel,
} from "@/utils/orderStatusFilters.js";
import { getRidersByRestaurantServices } from "@/services/riders.js";
import {
  createOrderPanelFilters,
  getOrderPanelQuery,
  getOrderPanelTitle,
} from "./orderPanelFilters.js";
import {
  getAvailablePaymentMethods,
  getConfiguredPaymentMethods,
} from "@/utils/components/PaymentUtils.jsx";
// ---------------

// ---- STYLES ----
const tableHeadStyle = {
  fontFamily: "fontFamily.primary",
  bgcolor: "background.paper",
  color: "primary.main",
  textAlign: "center",
  py: 0.5,
};
// ----------------

export const OrderPanel = ({
  user,
  cashSession = null,
  cashRegisterId = null,
}) => {
  const isElectronApp =
    typeof window !== "undefined" && Boolean(window.electronAPI);
  const { AlertComponent, showAlert } = useAlert();

  const [currentFilters, setFilters] = useState(createOrderPanelFilters);
  const [statusFilter, setStatusFilter] = useState([]);

  const [navbarHeight, setNavbarHeight] = useState(0);
  const [navbarModals, setNavbarModals] = useState({
    createOrder: false,
    editArrayOrders: false,
  });

  const { connection, hasUpdates, notificationVersion, acknowledgeUpdates } =
    useOrderRealtime({
      restaurantId: user?.id,
    });

  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [editingPanelInput, setEditingPanelInput] = useState(false);
  const hasPanelInteraction =
    selectedOrderIds.length > 0 ||
    editingPanelInput ||
    currentFilters.searchInput !== currentFilters.searchTerm;

  // PAGINADO
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(100);

  const handleChangePage = (event, newPage) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(Number.parseInt(event.target.value, 10));
    setPage(0);
  };

  // TRAEMOS LAS ORDENES DEL CONTEXT
  const {
    getAllOrders,
    filterOrderByDate,
    filterOrderByNamePhone,
    updateOrder,
  } = useOrders();

  const query = useMemo(
    () => getOrderPanelQuery(currentFilters, user?.id),
    [
      currentFilters.mode,
      currentFilters.searchTerm,
      currentFilters.period,
      currentFilters.date,
      user?.id,
    ],
  );

  const loadOrders = useCallback(
    (requested) => {
      const readOnly = { updateState: false };

      if (requested.mode === "search") {
        const numeric = /^\d+$/.test(requested.searchTerm);
        return filterOrderByNamePhone(
          numeric ? "" : requested.searchTerm,
          numeric ? requested.searchTerm : "",
          requested.restaurantId,
          readOnly,
        );
      }

      if (requested.period === "all")
        return getAllOrders(null, requested.restaurantId, readOnly);
      const [year, month, day] = requested.date.split("-");
      return filterOrderByDate(
        requested.period === "month" ? "" : day,
        month,
        year,
        requested.restaurantId,
        readOnly,
      );
    },
    [getAllOrders, filterOrderByDate, filterOrderByNamePhone],
  );

  const onLoadError = useCallback(
    (error) => showAlert(error?.message || String(error), "error"),
    [showAlert],
  );

  const {
    orders: allOrders,
    riders: availableRiders,
    isRefreshing,
    lastRefresh,
    isProtected,
    pendingUpdates,
    refresh,
    setInteractionBlocked,
  } = useOrderPanelData({
    query,
    loadOrders,
    loadRiders: getRidersByRestaurantServices,
    onSnapshot: acknowledgeUpdates,
    autoRefreshEnabled: !hasPanelInteraction,
    onError: onLoadError,
  });

  const fetchOrders = useCallback(() => refresh(), [refresh]);

  const enabledPaymentMethods = useMemo(
    () => getAvailablePaymentMethods(user),
    [user],
  );
  const [paymentMethodEditor, setPaymentMethodEditor] = useState(null);
  const [savingPaymentMethod, setSavingPaymentMethod] = useState(false);
  const paymentMethodSavingRef = useRef(false);
  const paymentMethodOrder = allOrders.find(
    (order) => order.id === paymentMethodEditor?.orderId,
  );

  const handleOpenPaymentMethod = (event, order) => {
    if (user?.role !== "admin" || order.isPaid || order.status === "CANCELADO")
      return;
    setInteractionBlocked("paymentMethod", true);
    setPaymentMethodEditor({
      anchorEl: event.currentTarget,
      orderId: order.id,
    });
  };

  const handleClosePaymentMethod = () => {
    if (paymentMethodSavingRef.current) return;
    setPaymentMethodEditor(null);
    setInteractionBlocked("paymentMethod", false);
  };

  const handleChangePaymentMethod = async (paymentMethod) => {
    if (paymentMethodSavingRef.current) return;

    if (
      user?.role !== "admin" ||
      !paymentMethodOrder ||
      paymentMethodOrder.isPaid ||
      paymentMethodOrder.status === "CANCELADO" ||
      !enabledPaymentMethods.some((method) => method.value === paymentMethod)
    ) {
      showAlert(
        "No se puede cambiar el método de pago de este pedido",
        "warning",
      );
      return;
    }

    if (paymentMethodOrder.paymentMethod === paymentMethod) {
      handleClosePaymentMethod();
      return;
    }

    paymentMethodSavingRef.current = true;
    setSavingPaymentMethod(true);
    try {
      await updateOrder(paymentMethodOrder.id, {
        paymentMethod,
        auditReason: "Cambio de método de pago desde acceso rápido",
      });
      showAlert("Método de pago actualizado", "success");
      setPaymentMethodEditor(null);
      await fetchOrders();
      setInteractionBlocked("paymentMethod", false);
    } catch (error) {
      showAlert(
        typeof error === "string"
          ? error
          : error?.message || "No se pudo actualizar el método de pago",
        "error",
      );
    } finally {
      paymentMethodSavingRef.current = false;
      setSavingPaymentMethod(false);
    }
  };

  useEffect(() => {
    if (notificationVersion > 0) refresh({ automatic: true });
  }, [notificationVersion, refresh]);

  const changeNavbarModal = useCallback(
    (modal, open) => {
      setInteractionBlocked(modal, open);
      setNavbarModals((current) => ({ ...current, [modal]: open }));
    },
    [setInteractionBlocked],
  );

  // ESTADOS PARA EDITAR EL PEDIDO
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(null);

  const handleOrdersUpdated = useCallback((updatedIds) => {
    setSelectedOrderIds((previous) =>
      previous.filter((id) => !updatedIds.includes(id)),
    );
  }, []);

  const selectedOrdersCheckbox = useMemo(
    () => allOrders.filter((order) => selectedOrderIds.includes(order.id)),
    [allOrders, selectedOrderIds],
  );

  useEffect(() => {
    setSelectedOrderIds((previous) =>
      previous.filter((id) => allOrders.some((order) => order.id === id)),
    );
  }, [allOrders]);
  const setSelectedOrdersCheckbox = useCallback((value) => {
    if (Array.isArray(value))
      setSelectedOrderIds(value.map((order) => order.id));
  }, []);

  useEffect(() => {
    setFilters(createOrderPanelFilters());
    setStatusFilter([]);
    setSelectedOrderIds([]);
    setPage(0);
  }, [user?.id]);

  const changeFilters = useCallback((patch) => {
    setFilters((previous) => ({
      ...previous,
      ...patch,
    }));
    setSelectedOrderIds([]);
    setPage(0);
  }, []);

  const handleSelectOrders = (event, order) => {
    if (event.target.checked) {
      setSelectedOrderIds((previous) =>
        previous.includes(order.id) ? previous : [...previous, order.id],
      );
    } else {
      setSelectedOrderIds((previous) =>
        previous.filter((id) => id !== order.id),
      );
    }
  };

  // SELECTED PRODUCTS CHECKBOX
  const handleSelectAll = (event) => {
    if (event.target.checked) {
      setSelectedOrdersCheckbox([...filteredOrders]);
    } else {
      setSelectedOrdersCheckbox([]);
    }
  };

  const [openModal, setOpenModal] = useState(false);

  const handleOpenModal = useCallback(
    (order, index) => {
      setInteractionBlocked("editOrder", true);
      setSelectedOrder(order);
      setSelectedOrderIndex(index);
      setOpenModal(true);
    },
    [setInteractionBlocked],
  );

  const handleCloseModal = useCallback(() => {
    setSelectedOrder(null);
    setSelectedOrderIndex(null);
    setOpenModal(false);
    setInteractionBlocked("editOrder", false);
  }, [setInteractionBlocked]);

  const [paymentConfirm, setPaymentConfirm] = useState({
    open: false,
    order: null,
    displayID: null,
  });
  const [payingOrderId, setPayingOrderId] = useState(null);

  const [cancelingPaymentOrderId, setCancelingPaymentOrderId] = useState(null);
  const [cancelPaymentConfirm, setCancelPaymentConfirm] = useState({
    open: false,
    order: null,
    displayID: null,
  });

  const handleOpenPaymentConfirm = useCallback(
    (order, displayID) => {
      if (!order?.id) return;

      if (order.isPaid) {
        showAlert("Este pedido ya se encuentra pagado", "info");
        return;
      }

      if (order.status === "CANCELADO") {
        showAlert(
          "No se puede registrar el pago desde esta acción en un pedido cancelado",
          "warning",
        );
        return;
      }

      setInteractionBlocked("payment", true);
      setPaymentConfirm({
        open: true,
        order,
        displayID,
      });
    },
    [showAlert, setInteractionBlocked],
  );

  const handleClosePaymentConfirm = useCallback(() => {
    if (payingOrderId) return;

    setPaymentConfirm({
      open: false,
      order: null,
      displayID: null,
    });
    setInteractionBlocked("payment", false);
  }, [payingOrderId, setInteractionBlocked]);

  const handleOpenCancelPaymentConfirm = useCallback(
    (order, displayID) => {
      if (user?.role !== "admin") {
        showAlert(
          "Solo el administrador puede cancelar el pago de un pedido",
          "warning",
        );
        return;
      }

      if (!order?.id) return;
      if (!order.isPaid) {
        showAlert("Este pedido ya se encuentra pendiente de pago", "info");
        return;
      }

      setInteractionBlocked("cancelPayment", true);
      setCancelPaymentConfirm({
        open: true,
        order,
        displayID,
      });
    },
    [user?.role, showAlert, setInteractionBlocked],
  );

  const handleCloseCancelPaymentConfirm = useCallback(() => {
    if (cancelingPaymentOrderId) return;

    setCancelPaymentConfirm({
      open: false,
      order: null,
      displayID: null,
    });
    setInteractionBlocked("cancelPayment", false);
  }, [cancelingPaymentOrderId, setInteractionBlocked]);

  const orderTypeFilter = currentFilters.orderType;

  const handleStatusChange = (status) => {
    setStatusFilter(status);
    setSelectedOrderIds([]);
    setPage(0);
  };
  const handleOrderTypeChange = (orderType) => changeFilters({ orderType });
  const handleClearTableFilters = () => {
    setStatusFilter([]);
    changeFilters({ orderType: "TODOS" });
  };

  const ordersFilteredByType = useMemo(() => {
    if (orderTypeFilter === "TODOS") return allOrders;
    return allOrders.filter((order) => order.orderType === orderTypeFilter);
  }, [allOrders, orderTypeFilter]);

  const filteredOrders = useMemo(() => {
    return filterOrdersByStatuses(ordersFilteredByType, statusFilter);
  }, [ordersFilteredByType, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = {
      TODOS: ordersFilteredByType.length,
    };

    ordersFilteredByType.forEach((order) => {
      counts[order.status] = (counts[order.status] || 0) + 1;
    });

    return counts;
  }, [ordersFilteredByType]);

  const orderTypeCounts = useMemo(() => {
    const baseOrders = filterOrdersByStatuses(allOrders, statusFilter);

    const counts = { TODOS: baseOrders.length };

    baseOrders.forEach((order) => {
      counts[order.orderType] = (counts[order.orderType] || 0) + 1;
    });

    return counts;
  }, [allOrders, statusFilter]);

  const handleConfirmMarkPaid = useCallback(
    async (payments) => {
      const targetOrder = paymentConfirm.order;

      if (!targetOrder?.id || targetOrder.isPaid || payingOrderId) return;

      setPayingOrderId(targetOrder.id);

      try {
        await updateOrder(targetOrder.id, {
          isPaid: true,
          cashRegisterId,
          ...(targetOrder.paymentMethod === "COMBINADO" ? { payments } : {}),
          auditReason: "Pedido marcado como pagado desde acceso rápido",
        });

        showAlert(
          `Pedido N° ${paymentConfirm.displayID || targetOrder.id} marcado como pagado`,
          "success",
        );

        setPaymentConfirm({
          open: false,
          order: null,
          displayID: null,
        });

        await fetchOrders();
        setInteractionBlocked("payment", false);
      } catch (error) {
        const errorMessage =
          typeof error === "string"
            ? error
            : error?.message || "Error desconocido";
        showAlert(errorMessage, "error");
      } finally {
        setPayingOrderId(null);
      }
    },
    [
      paymentConfirm,
      payingOrderId,
      cashRegisterId,
      updateOrder,
      showAlert,
      fetchOrders,
      setInteractionBlocked,
    ],
  );

  const handleConfirmCancelPayment = useCallback(async () => {
    const targetOrder = cancelPaymentConfirm.order;

    if (
      user?.role !== "admin" ||
      !targetOrder?.id ||
      !targetOrder.isPaid ||
      cancelingPaymentOrderId
    ) {
      return;
    }

    setCancelingPaymentOrderId(targetOrder.id);

    try {
      await updateOrder(targetOrder.id, {
        isPaid: false,
        auditReason: "Pago cancelado desde el acceso rápido del pedido",
      });

      showAlert(
        `El pago del pedido N° ${
          cancelPaymentConfirm.displayID || targetOrder.id
        } fue cancelado`,
        "success",
      );

      setCancelPaymentConfirm({
        open: false,
        order: null,
        displayID: null,
      });

      await fetchOrders();
      setInteractionBlocked("cancelPayment", false);
    } catch (error) {
      const errorMessage =
        typeof error === "string"
          ? error
          : error?.message || "No se pudo cancelar el pago";

      showAlert(errorMessage, "error");
    } finally {
      setCancelingPaymentOrderId(null);
    }
  }, [
    user?.role,
    cancelPaymentConfirm,
    cancelingPaymentOrderId,
    updateOrder,
    showAlert,
    fetchOrders,
    setInteractionBlocked,
  ]);

  const handleManualRefresh = useCallback(() => refresh(), [refresh]);

  const displayedPage = Math.min(
    page,
    Math.max(0, Math.ceil(filteredOrders.length / rowsPerPage) - 1),
  );

  useEffect(() => {
    setPage((previous) =>
      Math.min(
        previous,
        Math.max(0, Math.ceil(filteredOrders.length / rowsPerPage) - 1),
      ),
    );
  }, [filteredOrders.length, rowsPerPage]);

  const totalOrders = allOrders.length;

  return (
    <Box
      data-order-panel
      onFocusCapture={(event) => {
        if (
          event.currentTarget.contains(event.target) &&
          event.target.matches(
            "input:not([type='checkbox']):not([type='radio']), textarea, [role='combobox'], [contenteditable='true']",
          )
        ) {
          setEditingPanelInput(true);
        }
      }}
      onBlurCapture={(event) => {
        const next = event.relatedTarget;
        setEditingPanelInput(
          Boolean(
            next &&
            event.currentTarget.contains(next) &&
            next.matches(
              "input:not([type='checkbox']):not([type='radio']), textarea, [role='combobox'], [contenteditable='true']",
            ),
          ),
        );
      }}
      sx={{
        width: "100%",
        height: isElectronApp ? "calc(100vh - 112px)" : "auto",
        overflowY: isElectronApp ? "auto" : "visible",
        overflowX: isElectronApp ? "auto" : "visible",
        pr: isElectronApp ? 1 : 0,
        pb: isElectronApp ? 3 : 0,
      }}
    >
      {/* PANELNAVBAR DE LOS PEDIDOS */}
      <AdminOrderNavbar
        handleRefresh={handleManualRefresh}
        selectedOrdersCheckbox={selectedOrdersCheckbox}
        onOrdersUpdated={handleOrdersUpdated}
        filters={currentFilters}
        onPeriodChange={(period) =>
          changeFilters(createOrderPanelFilters(period))
        }
        onSearchInputChange={(searchInput) =>
          setFilters((previous) => ({ ...previous, searchInput }))
        }
        onSearch={() => {
          const searchTerm = currentFilters.searchInput.trim();
          changeFilters({
            mode: searchTerm ? "search" : "date",
            searchTerm,
            searchInput: searchTerm,
          });
        }}
        onClearSearch={() =>
          changeFilters({ mode: "date", searchInput: "", searchTerm: "" })
        }
        onDateChange={(patch) =>
          changeFilters({
            ...patch,
            mode: "date",
            searchInput: "",
            searchTerm: "",
          })
        }
        disabled={isProtected}
        refreshing={isRefreshing}
        modalState={navbarModals}
        onModalChange={changeNavbarModal}
        onHeightChange={setNavbarHeight}
        cashSession={cashSession}
        cashRegisterId={cashRegisterId}
        showAlert={showAlert}
        connection={connection}
        hasUpdates={hasUpdates}
        isProtected={isProtected || hasPanelInteraction}
        lastRefresh={lastRefresh}
      />

      <LinearProgress
        aria-label="Actualizando pedidos"
        sx={{ visibility: isRefreshing ? "visible" : "hidden", mb: 1 }}
      />

      {pendingUpdates && isProtected && (
        <Alert severity="info" sx={{ mb: 1 }}>
          Actualización pendiente, se aplicará al terminar la operación.
        </Alert>
      )}

      <Box
        sx={{
          display: "flex",
          alignItems: "stretch",
          flexWrap: "wrap",
          gap: 2,
          mb: 2,
        }}
      >
        <OrderStatusIndicator
          totalOrders={allOrders}
          sx={{ flex: "1 1 300px", minWidth: 0 }}
        />

        {currentFilters.mode !== "search" &&
          currentFilters.period === "day" && (
            <RiderCountIndicator
              totalOrders={allOrders}
              availableRiders={availableRiders}
            />
          )}

        {currentFilters.mode !== "search" &&
          currentFilters.period !== "all" && (
            <OrderSummaryIndicator
              totalOrders={allOrders}
              title={
                currentFilters.period === "day"
                  ? "SUBTOTAL DEL DÍA SELECCIONADO"
                  : "SUBTOTAL DEL MES SELECCIONADO"
              }
            />
          )}
      </Box>

      {/* PEDIDOS */}
      <Paper
        sx={{
          bgcolor: "background.paper",
          width: "100%",
          mb: 2,
          borderRadius: 2,
          overflow: isElectronApp ? "visible" : "hidden",
        }}
      >
        <Typography
          sx={{
            display: "flex",
            justifyContent: "center",
            fontFamily: "fontFamily.terciary",
            fontWeight: 800,
            fontSize: "1rem",
            color: "primary.main",
            m: 1,
          }}
        >
          {getOrderPanelTitle(currentFilters)}
        </Typography>

        {/* BARRA DE FILTROS POR ESTADO */}
        <OrderTableFilters
          statusFilter={statusFilter}
          orderTypeFilter={orderTypeFilter}
          statusCounts={statusCounts}
          orderTypeCounts={orderTypeCounts}
          totalFilteredOrders={filteredOrders.length}
          onStatusChange={handleStatusChange}
          onOrderTypeChange={handleOrderTypeChange}
          onClearFilters={handleClearTableFilters}
        />

        <TableContainer
          sx={{
            maxHeight: isElectronApp
              ? "none"
              : { xs: "calc(100vh - 360px)", md: "calc(100vh - 390px)" },
            minHeight: isElectronApp ? "auto" : 260,
            overflow: isElectronApp ? "visible" : "auto",
            border: "1px solid",
            borderColor: "background.main",
          }}
        >
          {filteredOrders.length > 0 ? (
            <Table
              stickyHeader
              aria-label="collapsible table"
              sx={{
                minWidth: 1040,
                "& .MuiTableCell-stickyHeader": {
                  top: isElectronApp ? navbarHeight : 0,
                },
              }}
            >
              <TableHead sx={{ bgcolor: "background.paper" }}>
                <TableRow>
                  <TableCell
                    padding="checkbox"
                    sx={{ bgcolor: "background.paper" }}
                  >
                    <Checkbox
                      indeterminate={
                        selectedOrdersCheckbox.length > 0 &&
                        selectedOrdersCheckbox.length < filteredOrders.length
                      }
                      checked={
                        filteredOrders.length > 0 &&
                        selectedOrdersCheckbox.length === filteredOrders.length
                      }
                      onChange={handleSelectAll}
                      sx={{
                        color: "primary.main",
                        "&.Mui-checked": { color: "primary.main" },
                      }}
                    />
                  </TableCell>
                  <TableCell sx={tableHeadStyle}>N° PEDIDO</TableCell>
                  <TableCell sx={tableHeadStyle}>CLIENTE</TableCell>
                  <TableCell sx={tableHeadStyle}>PUNTOS</TableCell>
                  <TableCell sx={tableHeadStyle}>PAGO</TableCell>
                  <TableCell sx={tableHeadStyle}>TOTAL</TableCell>
                  <TableCell sx={tableHeadStyle}>FECHA/HORA</TableCell>
                  <TableCell sx={tableHeadStyle}>ENTREGA</TableCell>
                  <TableCell sx={tableHeadStyle}>ESTADO</TableCell>
                  <TableCell sx={tableHeadStyle}>MOD.</TableCell>
                </TableRow>
              </TableHead>

              <TableBody sx={{ bgcolor: "background.default" }}>
                {filteredOrders
                  .slice(
                    displayedPage * rowsPerPage,
                    displayedPage * rowsPerPage + rowsPerPage,
                  )
                  .map((order) => {
                    const globalIndex = allOrders.findIndex(
                      (o) => o.id === order.id,
                    );
                    return (
                      <OrderInfo
                        key={order.id}
                        order={order}
                        globalIndex={globalIndex}
                        totalInList={totalOrders}
                        handleSelectOrders={handleSelectOrders}
                        selectedOrdersCheckbox={selectedOrdersCheckbox}
                        handleOpenModal={handleOpenModal}
                        onEditPaymentMethod={
                          enabledPaymentMethods.length > 0 &&
                          user?.role === "admin"
                            ? handleOpenPaymentMethod
                            : undefined
                        }
                        disableEditPaymentMethod={isProtected || isRefreshing}
                        onMarkPaid={handleOpenPaymentConfirm}
                        onCancelPayment={handleOpenCancelPaymentConfirm}
                        canCancelPayment={user?.role === "admin"}
                        paymentUpdating={
                          payingOrderId === order.id ||
                          cancelingPaymentOrderId === order.id
                        }
                      />
                    );
                  })}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ p: 5, textAlign: "center" }}>
              <Typography
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.primary",
                  fontSize: "1rem",
                  mb: 1,
                }}
              >
                {isRefreshing
                  ? "Cargando pedidos..."
                  : "No hay pedidos para los filtros seleccionados"}
              </Typography>

              <Typography
                sx={{
                  fontFamily: "fontFamily.secondary",
                  color: "text.secondary",
                  fontSize: "0.9rem",
                }}
              >
                Estado:{" "}
                <Box
                  component="span"
                  sx={{ color: "primary.main", fontWeight: 800 }}
                >
                  {getOrderStatusesLabel(statusFilter)}
                </Box>
                {" · "}
                Entrega:{" "}
                <Box
                  component="span"
                  sx={{ color: "primary.main", fontWeight: 800 }}
                >
                  {orderTypeFilter === "TODOS" ? "TODAS" : orderTypeFilter}
                </Box>
              </Typography>
            </Box>
          )}
        </TableContainer>

        {filteredOrders.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[10, 20, 30, 50, 100]}
            component="div"
            count={filteredOrders.length}
            rowsPerPage={rowsPerPage}
            page={displayedPage}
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

      <Popover
        open={Boolean(paymentMethodEditor)}
        anchorEl={paymentMethodEditor?.anchorEl}
        onClose={handleClosePaymentMethod}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        transformOrigin={{ vertical: "top", horizontal: "center" }}
        PaperProps={{
          role: "dialog",
          "aria-label": "Cambiar método de pago",
          sx: {
            minWidth: 240,
            maxWidth: "calc(100vw - 32px)",
            bgcolor: "background.main",
          },
        }}
      >
        <Typography
          sx={{
            display: "flex",
            fontFamily: "fontFamily.primary",
            alignItems: "center",
            borderBottom: "1px solid",
            borderColor: "primary.main",
            gap: 1,
            px: 2,
            pt: 1.5,
          }}
        >
          MÉTODO DE PAGO
          {savingPaymentMethod && <CircularProgress size={15} />}
        </Typography>

        <List dense sx={{ bgcolor: "background.default" }}>
          {enabledPaymentMethods.map((method) => (
            <ListItemButton
              key={method.value}
              selected={paymentMethodOrder?.paymentMethod === method.value}
              disabled={
                savingPaymentMethod ||
                !paymentMethodOrder ||
                paymentMethodOrder.isPaid
              }
              onClick={() => handleChangePaymentMethod(method.value)}
            >
              <ListItemIcon sx={{ minWidth: 36, color: "primary.main" }}>
                {method.icon}
              </ListItemIcon>
              <ListItemText
                primary={method.value}
                primaryTypographyProps={{
                  fontFamily: "fontFamily.secondary",
                  fontSize: 13,
                }}
              />
            </ListItemButton>
          ))}
        </List>
      </Popover>

      <ModalConfirmOrderPaid
        open={paymentConfirm.open}
        order={paymentConfirm.order}
        displayID={paymentConfirm.displayID}
        loading={Boolean(payingOrderId)}
        onClose={handleClosePaymentConfirm}
        onConfirm={handleConfirmMarkPaid}
        enabledPaymentMethods={getConfiguredPaymentMethods(user)}
      />

      <ModalConfirmCancelOrderPayment
        open={cancelPaymentConfirm.open}
        order={cancelPaymentConfirm.order}
        displayID={cancelPaymentConfirm.displayID}
        loading={Boolean(cancelingPaymentOrderId)}
        onClose={handleCloseCancelPaymentConfirm}
        onConfirm={handleConfirmCancelPayment}
      />

      {/* MODAL EDIT ORDER */}
      <ModalEditOrder
        show={openModal}
        onClose={handleCloseModal}
        showAlert={showAlert}
        showOrder={selectedOrder}
        showOrderIndex={selectedOrderIndex}
        cashSession={cashSession}
        cashRegisterId={cashRegisterId}
        onOrderUpdated={fetchOrders}
      />

      {AlertComponent}
    </Box>
  );
};
