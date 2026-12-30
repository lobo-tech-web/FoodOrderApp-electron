import { useState, useEffect, useMemo, useCallback } from "react";

// ---- Material UI ----
import {
  Alert,
  Box,
  Paper,
  LinearProgress,
  TablePagination,
  Typography,
} from "@mui/material";
// -------------------

// ---- CONTEXT ----
import { useOrders } from "@/context/Orders.jsx";
// -----------------

// ---- HOOKS ----
import { useOrderRealtime } from "@/hooks/useOrderRealtime.js";
import { useOrderPanelData } from "@/hooks/useOrderPanelData.js";
import { getRidersByRestaurantServices } from "@/services/riders.js";
// ---------------

// ---- Components ----
import { StaffOrderActionsBar } from "./StaffOrderActionsBar/StaffOrderActionsBar.jsx";
import { OrderTableFilters } from "../../AdminPanel/OrderPanel/OrderTableFilters/OrderTableFilters.jsx";
import { OrderStatusIndicator } from "../../AdminPanel/OrderPanel/OrderStatusIndicator/OrderStatusIndicator.jsx";
import { RiderCountIndicator } from "../../AdminPanel/OrderPanel/RiderCountIndicator/RiderCountIndicator.jsx";
import { ModalEditOrder } from "@/components/PanelComponents/ModalEditOrder/ModalEditOrder.jsx";
import { ModalConfirmOrderPaid } from "@/components/PanelComponents/ModalConfirmOrderPaid/ModalConfirmOrderPaid.jsx";
// --------------------

// ---- Utils ----
import { getDateNowDayjs } from "@/utils/clientWorking.js";
import { filterOrdersByStatuses } from "@/utils/orderStatusFilters.js";
import { getConfiguredPaymentMethods } from "@/utils/components/PaymentUtils.jsx";
import {
  ORDER_STATUS,
  isTerminalOrderStatus,
  hasOrderPermission,
} from "@/utils/orderEditRules.js";
// ---------------

// ---- Shared ----
import { StaffOrdersTable } from "../shared/StaffOrdersTable.jsx";
import { StaffOrdersCards } from "../shared/StaffOrdersCards.jsx";
import { ModalKitchenOrderStatus } from "@/components/PanelComponents/ModalKitchenOrderStatus/ModalKitchenOrderStatus.jsx";
// ----------------

export const StaffOrderPanel = ({
  user,
  cashSession,
  cashRegisterId,
  showAlert,
}) => {
  const isElectronApp =
    typeof window !== "undefined" && Boolean(window.electronAPI);

  const [navbarHeight, setNavbarHeight] = useState(0);
  const [navbarModals, setNavbarModals] = useState({
    createOrder: false,
    editArrayOrders: false,
  });

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(50);

  const [period, setPeriod] = useState("day");
  const isKitchen = user?.staffRole === "kitchen";
  const effectivePeriod = isKitchen ? "day" : period;
  const { filterOrderByDate, updateOrder } = useOrders();

  const restaurantId = user?.role === "staff" ? user.restaurantId : user?.id;
  const canReadOrders = hasOrderPermission(user, "read");
  const canUpdateStatus = hasOrderPermission(user, "updateStatus");
  const canMarkPaid = hasOrderPermission(user, "markPaid");

  const { connection, hasUpdates, notificationVersion, acknowledgeUpdates } =
    useOrderRealtime({
      restaurantId: canReadOrders ? restaurantId : null,
    });

  const query = useMemo(() => {
    const { day, month, year } = getDateNowDayjs();
    return {
      restaurantId: canReadOrders ? restaurantId : null,
      mode: "date",
      period: effectivePeriod,
      date: year + "-" + month + "-" + day,
    };
  }, [restaurantId, canReadOrders, effectivePeriod]);

  const loadOrders = useCallback(
    (requested) => {
      const [year, month, day] = requested.date.split("-");
      return filterOrderByDate(
        requested.period === "day" ? day : "",
        month,
        year,
        requested.restaurantId,
        { updateState: false },
      );
    },
    [filterOrderByDate],
  );

  const onLoadError = useCallback(
    (error) => showAlert?.(error?.message || String(error), "error"),
    [showAlert],
  );

  const [selectedOrderIds, setSelectedOrderIds] = useState([]);

  const loadStaffRiders = useCallback(
    (id) =>
      isKitchen ? Promise.resolve([]) : getRidersByRestaurantServices(id),
    [isKitchen],
  );

  const {
    orders: allOrders,
    riders: availableRiders,
    isRefreshing,
    lastRefresh,
    isProtected,
    refresh,
    setInteractionBlocked,
  } = useOrderPanelData({
    query,
    loadOrders,
    loadRiders: loadStaffRiders,
    autoRefreshEnabled: selectedOrderIds.length === 0,
    onError: onLoadError,
    onSnapshot: acknowledgeUpdates,
  });

  const selectedOrdersCheckbox = useMemo(
    () => allOrders.filter((order) => selectedOrderIds.includes(order.id)),
    [allOrders, selectedOrderIds],
  );

  const setSelectedOrdersCheckbox = useCallback(
    (value) => {
      setSelectedOrderIds((previous) => {
        const previousOrders = allOrders.filter((order) =>
          previous.includes(order.id),
        );
        const next =
          typeof value === "function" ? value(previousOrders) : value;
        return next.map((order) => order.id);
      });
    },
    [allOrders],
  );
  const fetchOrders = useCallback(() => refresh(), [refresh]);

  const changeNavbarModal = useCallback(
    (modal, open) => {
      setInteractionBlocked(modal, open);
      setNavbarModals((current) => ({ ...current, [modal]: open }));
    },
    [setInteractionBlocked],
  );

  const handleOrdersUpdated = useCallback((ids) => {
    setSelectedOrderIds((previous) =>
      previous.filter((id) => !ids.includes(id)),
    );
  }, []);

  const [statusFilter, setStatusFilter] = useState([]);
  const [orderTypeFilter, setOrderTypeFilter] = useState("TODOS");

  const resetFilterSelection = () => {
    setPage(0);
    setSelectedOrderIds([]);
  };

  const handleStatusChange = (value) => {
    setStatusFilter(value);
    resetFilterSelection();
  };

  const handleOrderTypeChange = (value) => {
    setOrderTypeFilter(value);
    resetFilterSelection();
  };

  const handleClearFilters = () => {
    setStatusFilter([]);
    setOrderTypeFilter("TODOS");
    resetFilterSelection();
  };

  const panelOrders = useMemo(
    () =>
      isKitchen
        ? allOrders.filter(
            (order) =>
              ![
                ORDER_STATUS.READY,
                ORDER_STATUS.FINISHED,
                ORDER_STATUS.CANCELLED,
              ].includes(order.status),
          )
        : allOrders,
    [allOrders, isKitchen],
  );

  const ordersFilteredByType = useMemo(
    () =>
      orderTypeFilter === "TODOS"
        ? panelOrders
        : panelOrders.filter((order) => order.orderType === orderTypeFilter),
    [panelOrders, orderTypeFilter],
  );

  const filteredOrders = useMemo(
    () => filterOrdersByStatuses(ordersFilteredByType, statusFilter),
    [ordersFilteredByType, statusFilter],
  );

  const displayedPage = Math.min(
    page,
    Math.max(0, Math.ceil(filteredOrders.length / rowsPerPage) - 1),
  );

  const statusCounts = useMemo(() => {
    const counts = { TODOS: ordersFilteredByType.length };
    ordersFilteredByType.forEach((order) => {
      counts[order.status] = (counts[order.status] || 0) + 1;
    });
    return counts;
  }, [ordersFilteredByType]);

  const orderTypeCounts = useMemo(() => {
    const base = filterOrdersByStatuses(panelOrders, statusFilter);
    const counts = { TODOS: base.length };
    base.forEach((order) => {
      counts[order.orderType] = (counts[order.orderType] || 0) + 1;
    });
    return counts;
  }, [panelOrders, statusFilter]);

  const isCashOpen = Boolean(
    cashRegisterId &&
    cashSession?.id &&
    cashSession.status === "OPEN" &&
    String(cashSession.cashRegisterId) === String(cashRegisterId),
  );

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(null);
  const [openOrderModal, setOpenOrderModal] = useState(false);

  const handleOpenOrderModal = useCallback(
    (order, index) => {
      setInteractionBlocked("editOrder", true);
      setSelectedOrder(order);
      setSelectedOrderIndex(index);
      setOpenOrderModal(true);
    },
    [setInteractionBlocked],
  );

  const handleCloseOrderModal = useCallback(() => {
    setSelectedOrder(null);
    setSelectedOrderIndex(null);
    setInteractionBlocked("editOrder", false);
    setOpenOrderModal(false);
  }, [setInteractionBlocked]);

  const [payingOrderId, setPayingOrderId] = useState(null);

  const [paymentConfirm, setPaymentConfirm] = useState({
    open: false,
    order: null,
    displayID: null,
  });

  const handleOpenPaymentConfirm = useCallback(
    (order, displayID) => {
      if (!order?.id) return;

      if (!canMarkPaid) {
        showAlert?.("No tienes permisos para registrar cobros", "warning");
        return;
      }

      if (!isCashOpen) {
        showAlert?.(
          "Debes seleccionar una caja abierta para registrar el cobro",
          "warning",
        );
        return;
      }

      if (order.isPaid) {
        showAlert?.("Este pedido ya se encuentra pagado", "info");
        return;
      }

      if (order.status === "CANCELADO") {
        showAlert?.(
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
    [canMarkPaid, isCashOpen, showAlert, setInteractionBlocked],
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

  const selectableOrders = useMemo(() => {
    if (!isCashOpen || !canUpdateStatus) return [];

    return filteredOrders.filter(
      (order) => !isTerminalOrderStatus(order.status),
    );
  }, [filteredOrders, isCashOpen, canUpdateStatus]);

  const handleSelectOrders = (event, order) => {
    if (!isCashOpen || !canUpdateStatus) return;

    if (isTerminalOrderStatus(order.status)) return;

    if (event.target.checked) {
      setSelectedOrdersCheckbox((prev) => [...prev, order]);
    } else {
      setSelectedOrdersCheckbox((prev) =>
        prev.filter((o) => o.id !== order.id),
      );
    }
  };

  const handleConfirmMarkPaid = useCallback(
    async (payments) => {
      const targetOrder = paymentConfirm.order;
      if (!targetOrder?.id || targetOrder.isPaid || payingOrderId) {
        return;
      }

      if (!canMarkPaid) {
        showAlert?.("No tienes permisos para registrar cobros", "warning");
        return;
      }

      if (!isCashOpen) {
        showAlert(
          "Debes seleccionar una caja abierta para registrar el cobro",
          "warning",
        );
        return;
      }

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
            : error?.message || "No se pudo marcar el pedido como pagado";
        showAlert(errorMessage, "error");
      } finally {
        setPayingOrderId(null);
      }
    },
    [
      canMarkPaid,
      isCashOpen,
      paymentConfirm,
      payingOrderId,
      cashRegisterId,
      updateOrder,
      showAlert,
      fetchOrders,
      setInteractionBlocked,
    ],
  );

  // SELECTED PRODUCTS CHECKBOX
  const handleSelectAll = (event) => {
    if (!isCashOpen || !canUpdateStatus) return;

    if (event.target.checked) {
      setSelectedOrdersCheckbox([...selectableOrders]);
    } else {
      setSelectedOrdersCheckbox([]);
    }
  };

  useEffect(() => {
    setPage((previous) =>
      Math.min(
        previous,
        Math.max(0, Math.ceil(filteredOrders.length / rowsPerPage) - 1),
      ),
    );
  }, [filteredOrders.length, rowsPerPage]);

  useEffect(() => {
    if (notificationVersion > 0) refresh({ automatic: true });
  }, [notificationVersion, refresh]);

  useEffect(() => {
    setSelectedOrderIds((previous) =>
      previous.filter((id) => allOrders.some((order) => order.id === id)),
    );
  }, [allOrders]);

  useEffect(() => {
    setSelectedOrderIds([]);
    setPage(0);
  }, [restaurantId]);

  if (!canReadOrders) {
    return (
      <Alert severity="warning">
        No tenés permisos para consultar pedidos.
      </Alert>
    );
  }

  return (
    <Box
      data-staff-order-panel
      sx={{
        width: "100%",
        height: isElectronApp ? "calc(100vh - 112px)" : "auto",
        overflowY: isElectronApp ? "auto" : "visible",
        overflowX: isElectronApp ? "auto" : "visible",
        pr: isElectronApp ? 1 : 0,
        pb: isElectronApp ? 3 : 0,
      }}
    >
      <StaffOrderActionsBar
        user={user}
        cashSession={cashSession}
        cashRegisterId={cashRegisterId}
        selectedOrders={selectedOrdersCheckbox}
        loading={isRefreshing}
        period={effectivePeriod}
        onPeriodChange={(nextPeriod) => {
          if (isKitchen) return;
          setPeriod(nextPeriod);
          resetFilterSelection();
        }}
        periodDisabled={isProtected}
        onRefresh={fetchOrders}
        modalState={navbarModals}
        onModalChange={changeNavbarModal}
        onOrdersUpdated={handleOrdersUpdated}
        onHeightChange={setNavbarHeight}
        realtime={{
          connection,
          hasUpdates,
          isProtected: isProtected || selectedOrderIds.length > 0,
          isRefreshing,
          lastRefresh,
          onRefresh: fetchOrders,
        }}
        showAlert={showAlert}
      />

      <LinearProgress
        aria-label="Actualizando pedidos"
        sx={{ visibility: isRefreshing ? "visible" : "hidden", mb: 1 }}
      />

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
          totalOrders={panelOrders}
          sx={{ flex: "1 1 300px", minWidth: 0 }}
        />

        {availableRiders.length > 0 &&
          effectivePeriod === "day" &&
          !isKitchen && (
            <RiderCountIndicator
              totalOrders={panelOrders}
              availableRiders={availableRiders}
            />
          )}
      </Box>

      <Paper
        elevation={0}
        sx={{
          bgcolor: "background.main",
          width: "100%",
          mb: 2,
          borderRadius: 2,
          overflow: "hidden",
        }}
      >
        <Typography
          variant="h6"
          sx={{
            fontFamily: "fontFamily.primary",
            display: "flex",
            justifyContent: "center",
            color: "text.primary",
            m: 2,
          }}
        >
          {effectivePeriod === "day" ? "PEDIDOS DE HOY" : "PEDIDOS DEL MES"}
        </Typography>

        <OrderTableFilters
          statusFilter={statusFilter}
          orderTypeFilter={orderTypeFilter}
          statusCounts={statusCounts}
          orderTypeCounts={orderTypeCounts}
          totalFilteredOrders={filteredOrders.length}
          onStatusChange={handleStatusChange}
          onOrderTypeChange={handleOrderTypeChange}
          onClearFilters={handleClearFilters}
        />

        {isKitchen ? (
          <StaffOrdersCards
            orders={filteredOrders.slice(
              displayedPage * rowsPerPage,
              (displayedPage + 1) * rowsPerPage,
            )}
            canEditStatus={isCashOpen && canUpdateStatus}
            onEditStatus={handleOpenOrderModal}
            isRefreshing={isRefreshing}
          />
        ) : (
          <StaffOrdersTable
            {...{
              filteredOrders,
              allOrders,
              displayedPage,
              rowsPerPage,
              isElectronApp,
              navbarHeight,
              isCashOpen,
              canUpdateStatus,
              selectedOrdersCheckbox,
              selectableOrders,
              handleSelectAll,
              handleSelectOrders,
              handleOpenOrderModal,
              handleOpenPaymentConfirm,
              payingOrderId,
              isRefreshing,
              statusFilter,
              orderTypeFilter,
            }}
          />
        )}

        {filteredOrders.length > 0 && (
          <TablePagination
            rowsPerPageOptions={[10, 20, 30, 50, 100]}
            component="div"
            count={filteredOrders.length}
            rowsPerPage={rowsPerPage}
            page={displayedPage}
            onPageChange={(_, newPage) => setPage(newPage)}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number.parseInt(event.target.value, 10));
              setPage(0);
            }}
            labelRowsPerPage="Mostrar:"
            labelDisplayedRows={({ from, to, count }) =>
              `${from}–${to} de ${count}`
            }
          />
        )}
      </Paper>

      <ModalConfirmOrderPaid
        open={paymentConfirm.open}
        order={paymentConfirm.order}
        displayID={paymentConfirm.displayID}
        loading={Boolean(payingOrderId)}
        onClose={handleClosePaymentConfirm}
        onConfirm={handleConfirmMarkPaid}
        enabledPaymentMethods={getConfiguredPaymentMethods(user)}
      />

      {isKitchen ? (
        <ModalKitchenOrderStatus
          key={selectedOrder?.id || "closed"}
          open={openOrderModal}
          order={selectedOrder}
          user={user}
          cashSession={cashSession}
          cashRegisterId={cashRegisterId}
          onClose={handleCloseOrderModal}
          onOrderUpdated={fetchOrders}
          showAlert={showAlert}
        />
      ) : (
        <ModalEditOrder
          show={openOrderModal}
          onClose={handleCloseOrderModal}
          showAlert={showAlert}
          showOrder={selectedOrder}
          showOrderIndex={selectedOrderIndex}
          cashSession={cashSession}
          cashRegisterId={cashRegisterId}
          onOrderUpdated={fetchOrders}
        />
      )}
    </Box>
  );
};
